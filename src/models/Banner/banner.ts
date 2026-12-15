import z from 'zod';

const LocalizedField = z.object({
	en: z.string(),
	uk: z.string(),
});

export const BannerSchema = z.object({
	id: z.string(),
	// Only https links: a javascript: URL would run in the OneVello origin (security audit L2).
	link: z.string().url().refine((value) => value.startsWith('https://'), { message: 'Banner link must use https' }),
	imageUrl: LocalizedField,
	text: LocalizedField,
	appName: z.string(),
	isActive: z.boolean(),
});

export type BannerType = z.infer<typeof BannerSchema>;
export type BannerLocale = keyof z.infer<typeof LocalizedField>;
