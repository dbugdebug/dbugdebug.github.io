import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

const blog = defineCollection({
  loader: glob({ base: "./src/content/blog", pattern: "**/*.{md,mdx}" }),
  schema: z.object({
    title: z.string(),
    description: z.string().default(""),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    lang: z.enum(["zh", "en"]).default("zh"),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
    comments: z.boolean().default(true),
    cover: z.string().optional(),
  }),
});

export const collections = { blog };
