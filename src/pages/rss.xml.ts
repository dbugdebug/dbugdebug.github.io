import rss from "@astrojs/rss";
import { getCollection } from "astro:content";
import type { APIContext } from "astro";

export async function GET(context: APIContext) {
  const posts = await getCollection("blog", ({ data }) => !data.draft);
  return rss({
    title: "ASTER / FIELD NOTES",
    description: "Technology, research, projects and notes.",
    site: context.site!,
    items: posts.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf()).map((post) => {
      const [lang, ...slug] = post.id.split("/");
      return {
        title: post.data.title,
        description: post.data.description,
        pubDate: post.data.pubDate,
        link: `/${lang}/blog/${slug.join("/")}/`,
      };
    }),
    customData: "<language>zh-cn</language>",
  });
}
