CREATE TABLE "gallery_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"category" text DEFAULT '' NOT NULL,
	"image" jsonb,
	"sample" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "gallery_images_order_idx" ON "gallery_images" USING btree ("sort_order");--> statement-breakpoint
-- The Videos page became the Gallery page: its search-engine entry moves with it.
-- Details an administrator changed are kept; only the values the site started with are brought up to date.
UPDATE "seo_pages" SET "key" = 'gallery' WHERE "key" = 'videos' AND NOT EXISTS (SELECT 1 FROM "seo_pages" WHERE "key" = 'gallery');--> statement-breakpoint
UPDATE "seo_pages" SET "title" = 'Gallery' WHERE "key" = 'gallery' AND "title" = 'Videos';--> statement-breakpoint
UPDATE "seo_pages" SET "canonical" = '/gallery' WHERE "key" = 'gallery' AND "canonical" = '/videos';--> statement-breakpoint
UPDATE "seo_pages" SET "description" = 'Photographs and videos from Aaliya Mindfulness Center: counseling, mindfulness practice, training, awareness talks and community work.' WHERE "key" = 'gallery' AND "description" = 'Talks, guided practices and conversations on mental health and mindfulness from Aaliya Mindfulness Center.';
