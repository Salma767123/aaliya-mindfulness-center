-- Gallery videos are YouTube links only: video files are no longer uploaded, and no other
-- video site is embedded. An entry that pointed at Vimeo or at an uploaded file keeps its
-- title, poster and text, and goes back to "No video linked" until a YouTube link is added.
-- Nothing is deleted from storage: an uploaded video file stays in the Media library, where
-- an administrator can remove it.
UPDATE "videos" SET "source_type" = 'none', "source_url" = '' WHERE "source_type" NOT IN ('youtube', 'none');
