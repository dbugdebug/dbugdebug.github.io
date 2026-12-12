export function formatDate(date: Date, lang: "zh" | "en" = "zh") {
  return new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function getPostPath(lang: string, id: string) {
  const prefix = id.startsWith(`${lang}/`) ? id.slice(lang.length + 1) : id;
  return `/${lang}/blog/${prefix}/`;
}
