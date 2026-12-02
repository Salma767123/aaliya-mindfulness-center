import type { Metadata } from "next";
import { getGalleryAlbums, getGalleryImages, getVideoCategories, getVideos } from "@/lib/api";
import { pageMetadata } from "@/lib/seo";
import { GalleryHero } from "@/components/gallery/gallery-hero";
import { PhotoWall } from "@/components/gallery/photo-wall";
import { CallToAction } from "@/components/layout/call-to-action";
import { PageTransition } from "@/components/layout/page-transition";
import { IntroHeading } from "@/components/motion/intro-heading";
import { VideoLibrary } from "@/components/videos/video-library";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("gallery");
}

/** The Gallery: photographs first, then the videos. Each section is left out while it has nothing in it. */
export default async function GalleryPage() {
  const [photos, albums, videos, categories] = await Promise.all([getGalleryImages(), getGalleryAlbums(), getVideos(), getVideoCategories()]);

  return (
    <PageTransition>
      <GalleryHero
        photos={photos}
        videos={videos}
        lede="Photographs from sessions, workshops and community programmes, with talks and guided practices to watch."
        header={
          <>
            <p className="eyebrow intro-fade flex items-center gap-3 text-emerald-700">
              <span aria-hidden className="size-2.5 shape-leaf bg-emerald-600" />
              Gallery
            </p>
            {/* Two lines up to small laptops; from 1440px, where it fits beside the introduction, the heading runs as one line. */}
            <IntroHeading
              text={"Moments\n*worth pausing for.*"}
              delay={0.1}
              className="display-xl mt-5 text-ink min-[90rem]:[&>span+span]:ml-[0.2em] min-[90rem]:[&>span]:inline"
            />
          </>
        }
      />

      {photos.length ? <PhotoWall photos={photos} albums={albums} /> : null}
      {videos.length ? <VideoLibrary videos={videos} categories={categories} /> : null}

      <CallToAction heading={"Rather talk\n*in person?*"} />
    </PageTransition>
  );
}
