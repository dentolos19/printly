import { AlertTriangle } from "lucide-react";
import { type ImgHTMLAttributes, useState } from "react";

export const PLACEHOLDER_SVG = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200' viewBox='0 0 200 200'%3E%3Crect width='200' height='200' fill='%23f3f4f6'/%3E%3Ctext x='100' y='95' text-anchor='middle' fill='%239ca3af' font-family='system-ui' font-size='14'%3EImage%3C/text%3E%3Ctext x='100' y='115' text-anchor='middle' fill='%239ca3af' font-family='system-ui' font-size='14'%3EUnavailable%3C/text%3E%3C/svg%3E`;

type FallbackImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "onError"> & {
  /** Marks an image that could not load with a warning icon. */
  showBadge?: boolean;
};

/** Shows a placeholder when the image cannot load. */
export function FallbackImage({ showBadge = true, className, alt, ...props }: FallbackImageProps) {
  const [failed, setFailed] = useState(false);

  if (!failed) return <img {...props} alt={alt} className={className} onError={() => setFailed(true)} />;

  return (
    <div className={`relative ${className ?? ""}`}>
      <img {...props} alt={alt || "Unavailable"} className={className} src={PLACEHOLDER_SVG} />
      {showBadge && (
        <div className="absolute top-1 right-1 rounded-full bg-destructive/80 p-0.5" title="Asset failed to load">
          <AlertTriangle className="h-3 w-3 text-white" />
        </div>
      )}
    </div>
  );
}
