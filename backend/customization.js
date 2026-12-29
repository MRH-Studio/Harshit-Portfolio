export const additions = {
  profile:
    "instagram:url organizationGithub:url organizationIcon:orgIcon organizationVisible:bool organizationOrder:number greeting hireLabel hireLink:link projectsLabel projectsLink:link portraitX:number portraitY:number portraitScale:number portraitGlow:color portraitMotion:bool",
  branding:
    "brandIcon:asset navbarLogo:asset footerLogo:asset sidebarLogo:asset loginLogo:asset loadingLogo:asset heroLogo:asset favicon:asset sharingImage:asset",
  appearance: "accent:color background:color font:font layout:layout",
  navigation:
    "heading description:long icon:asset layout:layout accent:color image:asset link:link",
  settings:
    "footerHeading footerConnect nameLabel emailLabel phoneLabel subjectLabel serviceLabel budgetLabel messageLabel contactHeading contactButton reviewHeading reviewButton emptyReviews emptyProjects unavailableText privacyLabel termsLabel contactConfirmation reviewConfirmation",
  loading:
    "title subtitle background:color image:asset animation:animation color:color speed:number maximum:number progress:bool enabled:bool",
};
export const choices = {
  orgIcon: ["Organization", "GitHub", "Network"],
  font: ["System", "Humanist", "Editorial", "Monospace"],
  layout: ["Standard", "Compact", "Spacious"],
  animation: ["Pulse", "Orbit", "Sweep", "None"],
  theme: ["dark", "light"],
};
export function logoFor(b = {}, slot) {
  return (
    b[slot] ||
    (["favicon", "loadingLogo"].includes(slot) ? b.brandIcon : "") ||
    b.logo ||
    b.brandIcon ||
    ""
  );
}
export function brandBootstrap(branding, loading) {
  return JSON.stringify({ branding, loading }).replace(/</g, "\\u003c");
}
