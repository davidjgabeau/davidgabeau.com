# Camera roll

The locked grid uses CSS colors. After the server verifies the phone number,
eleven square thumbnails open a full-size viewer with a sketch toggle and
previous and next buttons. The last tile clears the session and hides the photos.
This familiarity check applies only on the website. The public source repository
includes the assets and the résumé data. Keep sensitive material out of it.

The accepted number follows `person.phone` in `lib/resume-data.json`.

`api/camera-roll.js` checks the number on the server and issues a signed,
HttpOnly, SameSite cookie valid for seven days. `CAMERA_ROLL_SECRET` must be a
random secret of at least 32 characters in the production Vercel environment.
Rotate that variable to invalidate all sessions. Neither the client nor the
handlers persist submitted numbers. There is no SMS or analytics event.

The original photos and sketches live in `private/camera-roll/` and are bundled
only with `api/camera-photo.js`. `scripts/build-public.mjs` stages the static
website into `public-site/`, excluding the private directory and API source.
Do not restore `outputDirectory` to `.` or copy the originals back into images.
The legacy blurred preview is public and no longer displayed.

To change the selection, update the files, the whitelist in the photo endpoint,
and the homepage's data-src attributes. The viewer adds -sketch to the image
identifier on demand. Adjust the grid column counts and regression checks if
the number of tiles changes.

Validate with the normal Vercel build command and `node scripts/check-camera-roll.mjs`.
Also verify a fresh browser cannot fetch photos, correct and incorrect entries,
return visits, closing, mobile layout, keyboard submission, and reduced motion.
