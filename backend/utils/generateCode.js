// Generates a random 4-digit numeric password (e.g. "0417", "8823"). Leading
// zeros are kept so every password is consistently 4 digits.
export const generateNumericPassword = () => {
  const n = Math.floor(Math.random() * 10000);
  return String(n).padStart(4, "0");
};
