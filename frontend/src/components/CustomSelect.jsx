import { useEffect, useRef, useState } from "react";

// A drop-in replacement for a native <select>. Native select popups are
// rendered by the browser outside the normal DOM (as an OS-level overlay),
// and that overlay is known to render incorrectly - or not open at all - while
// the page is in fullscreen mode via the Fullscreen API (a real, documented
// browser quirk, not something this app's code caused). Since fullscreen now
// stays active for a student's entire session, this component avoids the
// native popup entirely: the option list is just a normal positioned <div> in
// the page's own DOM, so it always renders correctly regardless of fullscreen.
const CustomSelect = ({ value, onChange, options, placeholder = "-- Select --", disabled = false }) => {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  useEffect(() => {
    if (!open) return undefined;

    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    // Use both mousedown and pointerdown to cover all input methods.
    // Using the capture phase ensures the handler runs before any child
    // stopPropagation calls, but we intentionally avoid that here so
    // children can still handle their own events normally.
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [open]);

  const handleToggle = () => {
    if (!disabled) setOpen((o) => !o);
  };

  const handleOptionMouseDown = (e) => {
    // Prevent the outside-click handler from firing before we process the
    // selection. Without this, some browsers (especially in fullscreen)
    // fire mousedown on the document before the click on the option,
    // causing the menu to close before the option's onClick runs.
    e.stopPropagation();
  };

  const handleOptionClick = (option) => {
    onChange(option);
    setOpen(false);
  };

  return (
    <div className={"custom-select" + (disabled ? " disabled" : "")} ref={wrapperRef}>
      <button
        type="button"
        className="custom-select-trigger"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={handleToggle}
        disabled={disabled}
      >
        <span className={value ? "" : "custom-select-placeholder"}>{value || placeholder}</span>
        <span className={"custom-select-chevron" + (open ? " open" : "")}>▾</span>
      </button>

      {open && (
        <div className="custom-select-menu" onMouseDown={(e) => e.stopPropagation()}>
          {options.length === 0 && <div className="custom-select-empty">No options available</div>}
          {options.map((option) => (
            <div
              key={option}
              className={"custom-select-option" + (option === value ? " selected" : "")}
              onMouseDown={handleOptionMouseDown}
              onClick={() => handleOptionClick(option)}
            >
              {option}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CustomSelect;
