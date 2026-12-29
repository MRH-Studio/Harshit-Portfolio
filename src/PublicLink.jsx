import React from "react";

export default function PublicLink({ href, target, rel, ...props }) {
  let external = false;
  if (href) {
    try {
      const url = new URL(href, window.location.href);
      external =
        /^https?:$/.test(url.protocol) && url.origin !== window.location.origin;
    } catch {
      // The browser handles an incomplete URL during an editor preview.
    }
  }
  const destination = external ? "_blank" : target;
  return (
    <a
      {...props}
      href={href}
      target={destination}
      rel={destination === "_blank" ? "noopener noreferrer" : rel}
    />
  );
}
