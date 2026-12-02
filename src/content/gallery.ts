import type { GalleryImage } from "@/types/content";
import { images } from "./images";

/**
 * Stand-in photographs for the Gallery page. They are stock pictures of the
 * kinds of work the center does, marked as samples, and are there to be replaced
 * with the center's own photographs from the admin panel (Gallery > Photos).
 * None of them is a poster of a sample video, so the page never shows a picture twice.
 */
export const galleryAlbums = ["Counseling", "Mindfulness", "Training & Talks", "Community", "The Center"] as const;

type Album = (typeof galleryAlbums)[number];

function photo(id: string, title: string, category: Album, image: GalleryImage["image"]): GalleryImage {
  return { id, title, category, image, sample: true };
}

export const galleryPhotos: GalleryImage[] = [
  photo("one-to-one-counseling", "One-to-one counseling", "Counseling", images.counselingHands),
  photo("guided-meditation", "Guided meditation practice", "Mindfulness", images.meditationStudio),
  photo("workshop-in-session", "A workshop in session", "Training & Talks", images.workshop),
  photo("community-circle", "A community sharing circle", "Community", images.communityCircle),
  photo("consultation-room", "The consultation room", "The Center", images.room),
  photo("support-in-conversation", "Support, one conversation at a time", "Counseling", images.supportHands),
  photo("awareness-talk", "An awareness talk", "Training & Talks", images.microphone),
  photo("quiet-by-the-water", "Quiet time by the water", "Mindfulness", images.lakeside),
  photo("outdoor-group-session", "An outdoor group session", "Community", images.grassCircle),
  photo("training-programme", "Participants at a training programme", "Training & Talks", images.groupSession),
  photo("calm-corner", "A calm corner of the center", "The Center", images.interiorPlants),
  photo("stillness-above-the-valley", "Stillness above the valley", "Mindfulness", images.meditation),
];
