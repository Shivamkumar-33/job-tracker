import { Heart } from "lucide-react";

export default function ApplicationFavoriteButton({ application, disabled, onToggle }) {
  const isFavorite = application.is_favorite === true;

  return (
    <button
      type="button"
      className="application-favorite"
      aria-label={`Favorite ${application.role} at ${application.company}`}
      aria-pressed={isFavorite}
      title={isFavorite ? "Remove from favorites" : "Add to favorites"}
      disabled={disabled}
      onClick={() => onToggle(application)}
    >
      <Heart size={18} aria-hidden="true" />
    </button>
  );
}
