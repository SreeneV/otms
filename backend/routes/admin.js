import express from "express";
import multer from "multer";
import XLSX from "xlsx";
import { parse } from "csv-parse/sync";
import path from "path";
import PDFDocument from "pdfkit";
import TestResult from "../models/TestResult.js";
import User from "../models/User.js";
import { protect, adminOnly } from "../middleware/auth.js";
import { generateNumericPassword } from "../utils/generateCode.js";

const router = express.Router();
router.use(protect, adminOnly);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// Build a mongo date filter from query params: from, to, period (day|week|month)
const buildDateFilter = ({ from, to, period }) => {
  const filter = {};
  const now = new Date();

  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
    return filter;
  }

  if (period === "day") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    filter.createdAt = { $gte: start };
  } else if (period === "week") {
    const start = new Date(now);
    start.setDate(start.getDate() - 7);
    filter.createdAt = { $gte: start };
  } else if (period === "month") {
    const start = new Date(now);
    start.setMonth(start.getMonth() - 1);
    filter.createdAt = { $gte: start };
  }
  return filter;
};

// @route GET /api/admin/dashboard  -> summary counts
router.get("/dashboard", async (req, res) => {
  const [studentCount, testCount, avgScoreAgg] = await Promise.all([
    User.countDocuments({ role: "student" }),
    TestResult.countDocuments(),
    TestResult.aggregate([{ $group: { _id: null, avg: { $avg: "$score" } } }]),
  ]);
  res.json({
    studentCount,
    testCount,
    averageScore: avgScoreAgg[0]?.avg?.toFixed(2) || 0,
  });
});

// @route GET /api/admin/students
router.get("/students", async (req, res) => {
  const students = await User.find({ role: "student" }).select("-password").sort({ createdAt: -1 });
  res.json({ students });
});

// @route PATCH /api/admin/students/:id/activate
router.patch("/students/:id/activate", async (req, res) => {
  const student = await User.findOne({ _id: req.params.id, role: "student" });
  if (!student) return res.status(404).json({ message: "Student not found" });
  student.isActive = true;
  await student.save();
  res.json({ message: `${student.name} has been activated`, student: student.toSafeObject() });
});

// @route PATCH /api/admin/students/:id/deactivate
router.patch("/students/:id/deactivate", async (req, res) => {
  const student = await User.findOne({ _id: req.params.id, role: "student" });
  if (!student) return res.status(404).json({ message: "Student not found" });
  student.isActive = false;
  student.isOnline = false;
  await student.save();
  res.json({ message: `${student.name} has been deactivated`, student: student.toSafeObject() });
});

// @route DELETE /api/admin/students/:id  - permanently removes the student and their test results
router.delete("/students/:id", async (req, res) => {
  const student = await User.findOne({ _id: req.params.id, role: "student" });
  if (!student) return res.status(404).json({ message: "Student not found" });

  await TestResult.deleteMany({ student: student._id });
  await student.deleteOne();

  res.json({ message: `${student.name} and their test results have been deleted` });
});

// @route DELETE /api/admin/students/bulk  - delete multiple students at once
// body: { ids: [...] }
router.delete("/students-bulk", async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ message: "ids array is required" });
  }
  const students = await User.find({ _id: { $in: ids }, role: "student" });
  await TestResult.deleteMany({ student: { $in: students.map((s) => s._id) } });
  const result = await User.deleteMany({ _id: { $in: ids }, role: "student" });
  res.json({ message: `${result.deletedCount} student(s) deleted`, deletedCount: result.deletedCount });
});

// @route POST /api/admin/students/generate-passwords
// Generates a fresh random 4-digit numeric password for a set of students (or
// every student), overwriting any existing password. This is the one and only
// time a newly generated password is returned in plaintext in the response -
// it's stored in plaintext too (see the User model comment), so it remains
// visible afterward via GET /api/admin/students and the export endpoints below.
// body: { ids: [...] } to target specific students, or { all: true } for everyone
router.post("/students/generate-passwords", async (req, res) => {
  const { ids, all } = req.body;

  const filter = { role: "student" };
  if (!all) {
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: "ids array is required unless all=true" });
    }
    filter._id = { $in: ids };
  }

  const students = await User.find(filter);
  if (!students.length) {
    return res.status(404).json({ message: "No matching students found" });
  }

  const results = [];
  for (const student of students) {
    const newPassword = generateNumericPassword();
    student.generatedPassword = newPassword;
    await student.save();
    results.push({
      id: student._id,
      name: student.name,
      rollNumber: student.rollNumber,
      standard: student.standard,
      section: student.section,
      generatedPassword: newPassword,
    });
  }

  res.json({
    message: `Generated new passwords for ${results.length} student(s)`,
    count: results.length,
    credentials: results,
  });
});

// @route GET /api/admin/students/template  -> download CSV template for bulk user upload
router.get("/students/template", (req, res) => {
  const header = "name,rollNumber,standard,section,dateOfBirth,password,email,mobile";
  const exampleWithSection = "Asha Devi,R001,10,A,2010-05-14,,,";
  const exampleNoSection = "Karthik S,R002,10,,2010-08-02,4821,,";
  const csv = `${header}\n${exampleWithSection}\n${exampleNoSection}\n`;
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=bulk_user_upload_template.csv");
  res.send(csv);
});

const BULK_USER_REQUIRED = ["name", "rollNumber", "standard", "dateOfBirth"];

// Normalizes + validates one row. `section`, `password`, `email`, and `mobile`
// are all optional - if `password` is left blank, the admin can generate one
// later from the dashboard for that student (individually, in bulk, or for
// everyone at once).
const rowToUser = (row, index) => {
  const missing = BULK_USER_REQUIRED.filter((h) => !row[h] || !String(row[h]).trim());
  if (missing.length) {
    throw new Error(`Row ${index + 2}: missing fields -> ${missing.join(", ")}`);
  }

  const dobRaw = String(row.dateOfBirth).trim();
  const parsedDob = new Date(dobRaw);
  if (Number.isNaN(parsedDob.getTime())) {
    throw new Error(`Row ${index + 2}: dateOfBirth "${dobRaw}" is not a valid date (use YYYY-MM-DD)`);
  }

  const doc = {
    name: String(row.name).trim(),
    rollNumber: String(row.rollNumber).trim(),
    standard: String(row.standard).trim(),
    dateOfBirth: parsedDob,
    role: "student",
  };

  if (row.section && String(row.section).trim()) doc.section = String(row.section).trim();
  if (row.email && String(row.email).trim()) doc.email = String(row.email).trim().toLowerCase();
  if (row.mobile && String(row.mobile).trim()) doc.mobile = String(row.mobile).trim();
  // password is optional in the template - only set it if the admin actually
  // supplied one; otherwise it's left unset until generated from the dashboard.
  if (row.password && String(row.password).trim()) {
    doc.generatedPassword = String(row.password).trim();
  }

  return { doc };
};

// @route POST /api/admin/students/bulk-upload  - multipart file field "file", .xlsx or .csv
router.post("/students/bulk-upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });

    const ext = path.extname(req.file.originalname).toLowerCase();
    let rows = [];

    if (ext === ".csv") {
      rows = parse(req.file.buffer.toString("utf-8"), {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
    } else if (ext === ".xlsx" || ext === ".xls") {
      const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
    } else {
      return res.status(400).json({ message: "Only .xlsx, .xls, or .csv files are supported" });
    }

    if (!rows.length) return res.status(400).json({ message: "File contains no data rows" });

    // Validate every row before touching the database - all-or-nothing, so a
    // typo halfway through the file doesn't leave a half-imported batch.
    const parsedRows = rows.map((row, i) => rowToUser(row, i));

    // Check for duplicate roll numbers within the file itself
    const rollNumbers = parsedRows.map((r) => r.doc.rollNumber);
    const dupesInFile = rollNumbers.filter((r, i) => rollNumbers.indexOf(r) !== i);
    if (dupesInFile.length) {
      return res.status(400).json({
        message: `Duplicate roll number(s) within the file: ${[...new Set(dupesInFile)].join(", ")}`,
      });
    }

    // Check for roll numbers/emails/mobiles that already exist in the database
    const existing = await User.findOne({
      $or: [
        { rollNumber: { $in: rollNumbers } },
        ...parsedRows.filter((r) => r.doc.email).map((r) => ({ email: r.doc.email })),
        ...parsedRows.filter((r) => r.doc.mobile).map((r) => ({ mobile: r.doc.mobile })),
      ],
    });
    if (existing) {
      return res.status(409).json({
        message: `A user with roll number, email, or mobile matching an existing account already exists (e.g. roll number "${existing.rollNumber || "n/a"}")`,
      });
    }

    // Standalone MongoDB (no replica set) can't do multi-document transactions,
    // so this compensates manually: if any insert in this batch fails partway
    // through, delete everything already inserted from THIS batch before
    // returning the error - so a failed upload never leaves a half-imported
    // batch sitting in the database for the next attempt to collide with.
    const insertedIds = [];
    const created = [];
    try {
      for (const { doc } of parsedRows) {
        const user = await User.create(doc);
        insertedIds.push(user._id);
        created.push({
          name: user.name,
          rollNumber: user.rollNumber,
          standard: user.standard,
          section: user.section,
          dateOfBirth: user.dateOfBirth ? user.dateOfBirth.toISOString().slice(0, 10) : undefined,
          generatedPassword: user.generatedPassword || undefined,
        });
      }
    } catch (insertErr) {
      if (insertedIds.length) {
        await User.deleteMany({ _id: { $in: insertedIds } });
      }
      throw insertErr;
    }

    res.status(201).json({
      message: `${created.length} student(s) created successfully`,
      count: created.length,
      credentials: created,
    });
  } catch (err) {
    res.status(400).json({ message: "Bulk upload failed", error: err.message });
  }
});

// @route GET /api/admin/students/credentials/export.csv
// query: ids (comma-separated, optional - defaults to every student)
router.get("/students/credentials/export.csv", async (req, res) => {
  const { ids } = req.query;
  const filter = { role: "student" };
  if (ids) filter._id = { $in: String(ids).split(",") };

  const students = await User.find(filter).sort({ rollNumber: 1 });

  const header = "Name,Roll Number,Standard,Section,Date of Birth,Password".split(",").join(",");
  const rows = students.map((s) =>
    [
      s.name,
      s.rollNumber || "",
      s.standard || "",
      s.section || "",
      s.dateOfBirth ? s.dateOfBirth.toISOString().slice(0, 10) : "",
      s.generatedPassword || "",
    ]
      .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
      .join(",")
  );

  const csv = [header, ...rows].join("\n");
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=student_credentials.csv");
  res.send(csv);
});

// @route GET /api/admin/students/credentials/export.xlsx
router.get("/students/credentials/export.xlsx", async (req, res) => {
  const { ids } = req.query;
  const filter = { role: "student" };
  if (ids) filter._id = { $in: String(ids).split(",") };

  const students = await User.find(filter).sort({ rollNumber: 1 });

  const data = students.map((s) => ({
    Name: s.name,
    "Roll Number": s.rollNumber || "",
    Standard: s.standard || "",
    Section: s.section || "",
    "Date of Birth": s.dateOfBirth ? s.dateOfBirth.toISOString().slice(0, 10) : "",
    Password: s.generatedPassword || "",
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Credentials");
  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader("Content-Disposition", "attachment; filename=student_credentials.xlsx");
  res.send(buffer);
});

// Draws a simple bordered table (header row + striped body rows), paginating
// automatically if the content runs past the bottom of the page (redrawing
// the header on each new page). pdfkit has no built-in table support, so this
// draws each cell's text and the grid lines manually.
const drawTable = (doc, { columns, rows }) => {
  const left = doc.page.margins.left;
  const tableWidth = columns.reduce((sum, c) => sum + c.width, 0);
  const pageBottom = doc.page.height - doc.page.margins.bottom;
  const headerHeight = 26;
  const rowHeight = 22;
  let y = doc.y;

  const drawHeader = () => {
    doc.rect(left, y, tableWidth, headerHeight).fill("#4f46e5");
    doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(9);
    let x = left;
    columns.forEach((col) => {
      doc.text(col.header, x + 6, y + 8, { width: col.width - 12, ellipsis: true });
      x += col.width;
    });
    doc.fillColor("#000000").font("Helvetica").fontSize(9);
    y += headerHeight;
  };

  const drawOuterAndColumnBorders = (tableTop, tableBottom) => {
    doc.strokeColor("#cbd5e1").lineWidth(1);
    let x = left;
    columns.forEach((col) => {
      doc.moveTo(x, tableTop).lineTo(x, tableBottom).stroke();
      x += col.width;
    });
    doc.moveTo(x, tableTop).lineTo(x, tableBottom).stroke(); // rightmost edge
  };

  const tableTop = y;
  drawHeader();

  rows.forEach((row, i) => {
    if (y + rowHeight > pageBottom) {
      drawOuterAndColumnBorders(tableTop, y);
      doc.addPage();
      y = doc.page.margins.top;
      drawHeader();
    }

    if (i % 2 === 1) {
      doc.rect(left, y, tableWidth, rowHeight).fill("#f4f6fb");
      doc.fillColor("#000000");
    }

    doc.font("Helvetica").fontSize(9);
    let x = left;
    columns.forEach((col) => {
      doc.text(String(row[col.key] ?? "-"), x + 6, y + 6, { width: col.width - 12, ellipsis: true });
      x += col.width;
    });

    doc
      .strokeColor("#e2e8f0")
      .lineWidth(1)
      .moveTo(left, y + rowHeight)
      .lineTo(left + tableWidth, y + rowHeight)
      .stroke();

    y += rowHeight;
  });

  drawOuterAndColumnBorders(tableTop, y);
  doc.strokeColor("#cbd5e1").moveTo(left, tableTop).lineTo(left + tableWidth, tableTop).stroke();
};

// @route GET /api/admin/students/credentials/export.pdf
router.get("/students/credentials/export.pdf", async (req, res) => {
  const { ids } = req.query;
  const filter = { role: "student" };
  if (ids) filter._id = { $in: String(ids).split(",") };

  const students = await User.find(filter).sort({ rollNumber: 1 });

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", "attachment; filename=student_credentials.pdf");

  const doc = new PDFDocument({ margin: 30, size: "A4", layout: "landscape" });
  doc.pipe(res);

  doc.fontSize(16).font("Helvetica-Bold").text("Student Login Credentials", { align: "center" });
  doc.font("Helvetica").fontSize(10).fillColor("#64748b").text(
    `Generated ${new Date().toLocaleString()} - ${students.length} student(s)`,
    { align: "center" }
  );
  doc.fillColor("#000000");
  doc.moveDown(1.2);

  const columns = [
    { key: "slNo", header: "#", width: 28 },
    { key: "name", header: "Name", width: 170 },
    { key: "rollNumber", header: "Roll No", width: 90 },
    { key: "standard", header: "Standard", width: 80 },
    { key: "section", header: "Section", width: 70 },
    { key: "dob", header: "Date of Birth", width: 100 },
    { key: "password", header: "Password", width: 90 },
  ];

  const rows = students.map((s, idx) => ({
    slNo: idx + 1,
    name: s.name,
    rollNumber: s.rollNumber || "-",
    standard: s.standard || "-",
    section: s.section || "-",
    dob: s.dateOfBirth ? s.dateOfBirth.toISOString().slice(0, 10) : "-",
    password: s.generatedPassword || "-",
  }));

  drawTable(doc, { columns, rows });

  doc.end();
});

// @route GET /api/admin/reports
// query: studentId, subject, chapter, from, to, period, page, limit
router.get("/reports", async (req, res) => {
  const { studentId, subject, chapter, from, to, period, page = 1, limit = 25 } = req.query;

  const filter = buildDateFilter({ from, to, period });
  if (studentId) filter.student = studentId;
  if (subject) filter.subject = subject;
  if (chapter) filter.chapter = chapter;

  const skip = (Number(page) - 1) * Number(limit);
  const [results, total] = await Promise.all([
    TestResult.find(filter)
      .populate("student", "name email mobile school state district")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit)),
    TestResult.countDocuments(filter),
  ]);

  res.json({ results, total, page: Number(page), pages: Math.ceil(total / limit) });
});

// @route GET /api/admin/reports/summary
// Aggregated stats grouped by subject / chapter / student, respecting the same filters
router.get("/reports/summary", async (req, res) => {
  const { studentId, subject, chapter, from, to, period, groupBy = "subject" } = req.query;

  const filter = buildDateFilter({ from, to, period });
  if (studentId) filter.student = new (await import("mongoose")).default.Types.ObjectId(studentId);
  if (subject) filter.subject = subject;
  if (chapter) filter.chapter = chapter;

  const groupField =
    groupBy === "student" ? "$student" : groupBy === "chapter" ? "$chapter" : "$subject";

  const pipeline = [
    { $match: filter },
    {
      $group: {
        _id: groupField,
        attempts: { $sum: 1 },
        averageScore: { $avg: "$score" },
        highestScore: { $max: "$score" },
        lowestScore: { $min: "$score" },
        passedCount: { $sum: { $cond: [{ $eq: ["$status", "passed"] }, 1, 0] } },
        reappearCount: { $sum: { $cond: [{ $eq: ["$status", "reappear"] }, 1, 0] } },
      },
    },
    { $sort: { attempts: -1 } },
  ];

  const data = await TestResult.aggregate(pipeline);

  if (groupBy === "student") {
    await TestResult.populate(data, { path: "_id", select: "name email mobile school" });
  }

  res.json({ groupBy, data });
});

// @route GET /api/admin/reports/export.csv
router.get("/reports/export.csv", async (req, res) => {
  const { studentId, subject, chapter, from, to, period } = req.query;
  const filter = buildDateFilter({ from, to, period });
  if (studentId) filter.student = studentId;
  if (subject) filter.subject = subject;
  if (chapter) filter.chapter = chapter;

  const results = await TestResult.find(filter)
    .populate("student", "name email mobile school state district")
    .sort({ createdAt: -1 });

  const header = [
    "Student Name",
    "Email",
    "Mobile",
    "School",
    "State",
    "District",
    "Subject",
    "Chapter",
    "Test Type",
    "Total Questions",
    "Score",
    "Correct",
    "Wrong",
    "Unattempted",
    "Status",
    "Date",
  ].join(",");

  const rows = results.map((r) =>
    [
      r.student?.name,
      r.student?.email,
      r.student?.mobile,
      r.student?.school,
      r.student?.state,
      r.student?.district,
      r.subject,
      r.chapter,
      r.testType,
      r.totalQuestions,
      r.score,
      r.correctCount,
      r.wrongCount,
      r.unattemptedCount,
      r.status,
      r.createdAt.toISOString(),
    ]
      .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
      .join(",")
  );

  const csv = [header, ...rows].join("\n");
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=test_report.csv");
  res.send(csv);
});

// @route GET /api/admin/reports/export.pdf
router.get("/reports/export.pdf", async (req, res) => {
  const { studentId, subject, chapter, from, to, period } = req.query;
  const filter = buildDateFilter({ from, to, period });
  if (studentId) filter.student = studentId;
  if (subject) filter.subject = subject;
  if (chapter) filter.chapter = chapter;

  const results = await TestResult.find(filter)
    .populate("student", "name email mobile school")
    .sort({ createdAt: -1 })
    .limit(500);

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", "attachment; filename=test_report.pdf");

  const doc = new PDFDocument({ margin: 30, size: "A4", layout: "landscape" });
  doc.pipe(res);

  doc.fontSize(16).text("Online Test Management System - Report", { align: "center" });
  doc.moveDown();
  doc.fontSize(9);

  results.forEach((r, idx) => {
    doc.text(
      `${idx + 1}. ${r.student?.name || "N/A"} | ${r.subject} - ${r.chapter} | ` +
        `Score: ${r.score}/${r.totalQuestions} | Status: ${r.status} | ${r.createdAt.toLocaleString()}`
    );
  });

  doc.end();
});

export default router;
