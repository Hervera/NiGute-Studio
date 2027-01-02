The logos are trademarks of their owners. Using an official file or an official
colour does not by itself mean a use is approved: check each owner's current rules
before you publish. What those rules said on 1 January 2027:

- TikTok: "You must not use TikTok logos, icons, symbols, or designs without prior
  written permission from TikTok", and its files are not to be redrawn, recoloured or
  modified. That page is written for apps that integrate with TikTok. The full brand
  guidelines at tiktokbrandhub.com could not be read, so ask TikTok before publishing
  its icon. https://developers.tiktok.com/doc/getting-started-design-guidelines
- LinkedIn: members may use the [in] logo in blue, black or white, among others as a
  link to their own page and in social media icon lists. Logos found elsewhere on the
  web are not approved, so the file to publish with is the one from
  brand.linkedin.com/downloads. https://brand.linkedin.com/in-logo
- X: the logo is black or white, white on dark and black on light, with clear space
  around it. From its Brand Quick Guide for external partners, August 2023.
- Instagram: use only the logos from Meta's Brand Resource Center. Broadcast, radio,
  outdoor advertising and print larger than A4 need permission.
  https://www.meta.com/brand/resources/instagram/instagram-brand/

Where the files come from:

- instagram.svg: the black glyph in Meta's asset pack, cropped to its edges. The pack
  also has a white and a gradient glyph. Parts of the gradient fall below 3:1 against
  the backgrounds here, so the app uses black or white.
- tiktok.svg: the single-colour note in TikTok's logo and button pack, cropped out of
  the sign-in button.
- linkedin.svg and x.svg: Simple Icons 13.21.0 and 16.42.0, under CC0 1.0 (LICENSE.md),
  which does not cover trademarks. LinkedIn's own download needs its agreement to be
  accepted, and X's toolkit could not be downloaded.
- nigute.png: the NiGute icon, which belongs to NiGute. src/model/logo.ts holds the same
  picture.
- nigute-wordmark.png: the NiGute wordmark shown in the header, trimmed and scaled down
  from NiGute's own file. Also in src/model/logo.ts.

src/model/social.ts holds the same paths, so the app needs no extra files. A test compares them.
