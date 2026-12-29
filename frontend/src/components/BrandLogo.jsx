export default function BrandLogo({ className = '', alt = 'श्री महाविष्णु ज्वेलर्स' }) {
  return (
    <span className={`mj-logo-badge ${className}`.trim()}>
      <img
        src="/mj-logo.jpg"
        alt={alt}
        className="mj-logo-img"
        loading="eager"
      />
    </span>
  );
}
