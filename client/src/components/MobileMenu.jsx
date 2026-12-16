import { Menu } from "lucide-react";

export default function MobileMenu({ children }) {
  function close(menu) {
    menu.open = false;
    menu.querySelector("summary").focus();
  }

  return (
    <details
      className="mobile-menu"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          event.currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") close(event.currentTarget);
      }}
    >
      <summary aria-label="Navigation menu">
        <Menu size={20} aria-hidden="true" />
      </summary>
      <div
        className="mobile-menu-links"
        onClick={(event) => {
          if (event.target.closest("a"))
            close(event.currentTarget.parentElement);
        }}
      >
        {children}
      </div>
    </details>
  );
}
