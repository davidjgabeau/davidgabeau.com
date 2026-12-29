# Camera roll

The locked CSS cover displays 12 synthetic color tiles. After unlock, the grid
shows 17 photos and a lock tile. The first six photos use the viewer’s pencil
filter. The older eleven have separate sketch files.

Set CAMERA_ROLL_PHONE as a sensitive production variable in Vercel. Use ten
digits including the area code. Missing or invalid configuration disables new
unlocks. Never use real digits in tests, docs, client code or résumé exports.

Anyone with the number can open the gallery. Older public commits contain
the previous résumé contact details. The original eleven photos are also
in the repository. Keep sensitive material out of this gallery.

The API checks the number on the server and issues a signed HttpOnly, SameSite
cookie valid for seven days. CAMERA_ROLL_SECRET must be a random secret of at
least 32 characters in the production Vercel environment. Rotate it to invalidate
all sessions. The handlers do not store submitted numbers or send SMS.

## Adding photos

Export outside the checkout. With ROLL_MEDIA_KEY set in the environment, run
`node scripts/import-roll.mjs slug /absolute/path/to/photo.jpeg`. This encodes a
metadata-free WebP, then encrypts it under a separate AES-256-GCM key. Only
commit the sealed file. The key is 32 random bytes expressed in hex. Vercel
production holds the key as a sensitive environment variable. Keep the Photos
album as the source for reimport. Reimport all sealed images under a fresh key
when replacing the key. Never log or commit it.

Update the whitelist in api/camera-photo.js and the tile list in index.html.
Mark tiles without a separate sketch with data-pencil. Update counts, grid
breakpoints and checks together. The private directory is bundled with the
photo function and must stay outside the public-site static output.

Run the build command in vercel.json. With no media key, checks assert that
sealed media fails closed. Production requires the key and verifies decryption.
Also check fresh and returning sessions, correct and incorrect numbers, locking,
mobile layout, keyboard submission and reduced motion.
