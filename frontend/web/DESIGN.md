# Storefront themes

## VASTRAA — Theme 5

Adapt the supplied Juice reference in
`design-references/juice-fY2-FA0Ci9N98KPeioWN4yvSnUjOrQ496Grw-UVRAMk/design.html`
through the shared Vastra homepage renderer with a scoped `vastraa` variant.
Use its ivory, burgundy and antique-gold palette, Cormorant Garamond headings,
Arimo body text, compact navigation, image-led category and product cards,
and responsive editorial sections. The three hero images rotate with accessible
arrow, dot and pause controls. The color palette and hero images are editable
from existing Store theme settings.

The reference's 31 original campaign photos are local assets in
`public/storefront/vastraa`; the font files and OFL licenses are beside them.
Shared catalog products retain their own images, names and prices. Collections,
pages, menus and footer configuration remain Store-wide and are styled by the
selected theme. No external tracking or simulated commerce behavior is used.

## Atelier Studio — Theme 4

Adapt the supplied reference in
`design-references/juice-i8rGR16gLsh333/design.html` through
`components/atelier-homepage.tsx` and a scoped CSS module. The reference's cream
`#FFFAF0`, ink `#252525`, soft `#EFEADF`, Lato text, Courier Prime branding,
inset 599px desktop hero, four-column products, 320px dark studio panel,
paired categories, wide editorial photo and split portrait establish the
layout. Mobile grids reduce to two columns and split features stack. Product
cards have 14px corners; focus states and 44px controls stay visible/readable.

Four original campaign assets live in `public/storefront/atelier`: hero studio,
fabric study, studio portrait and craft detail. These are replaceable theme
photographs, independent of actual catalog images. Store product cards and
category tiles always use the Store's product projection. Categories derive
only from names present in that projection. No fabricated review, certification,
shipping offer, sustainability claim, stock status or product variation is
carried over from the art-supplies reference. Footer links use real contact
details and working collection anchors. Cart, newsletter and chat await their
corresponding features. Asset prompts and font licenses accompany the files.

Atelier colors, fonts and four image slots are held in `atelier*` fields in the
existing private draft. The first three images are edited under Hero, and image
four under Editorial banner. Headline/hero description, studio heading, banner
copy, website name/logo and contact data use the existing shared controls.
Other themes' palettes and imagery remain independent.

## Juice Textiles — Theme 1

Theme 1 uses the user-provided Juice export in
`design-references/juice-gH4vy0NJyHJhq/design.html`, rendered by
`components/juice-homepage.tsx` with scoped CSS. Its saved identifier remains
`frontkit` for compatibility; the old iframe is no longer used by View store.

Preserve the monochrome portrait, plum `#230D29` ground, ivory `#F8F5E9` ink,
pale `#D2C9CE` wordmark, Instrument Serif headlines, Roboto Mono labels, paired
rounded photos, story panels and large footer wordmark. Responsive type and
touch targets remain legible; mobile campaign pairs stack. Reduced motion
disables entrance/reveal animation. Fonts and campaign photos live in
`public/storefront/juice`, with font licenses included.

Store logo/name, headlines, campaign label, craft story, editorial copy and
images come from the private draft. Ten campaign slots correspond to hero,
feature, the first collection pair, story companion, the second pair, craft,
and final pair. The separate banner image supplies the first story panel.
Juice palettes and font choice are held in optional `juice*` JSON properties;
existing theme visuals are preserved. Products use actual Store catalog media,
names and currency, with search over that projection. The footer uses actual
Store contacts. No demonstration address, simulated newsletter subscription,
unavailable bag control, fabricated rating, or external tracking is included.

## Vastra storefront theme

The following design system applies to the **Vastra** Online Store theme only.
It does not change the SelfX dashboard or Juice Textiles.

The **Vastra Teal** third theme shares the Store catalog and Homepage sections,
then uses a deep teal and antique gold palette, Manrope body text, warmer cards,
and a hero slider with automatic rotation, arrows, dots, and a pause control.
Reduced-motion preference starts it paused. Each slide has desktop and optional
mobile campaign images, copy, and buttons that lead only to available Homepage
sections. Compact product filter tabs use categories backed by this Store's
catalog. The original
teal hero images in `public/storefront/vastra-teal` are demonstration assets
that Stores can replace through the Hero settings panel.

## Creative direction

An editorial Indian garments and textiles homepage: image led, warm, restrained, and commercially clear. The layout follows a compact retail rhythm: campaign photography, concise Store information, category tiles, catalog cards, a signature edit, textile details, and a quiet footer. Reference stores and the supplied design reference informed the proportions; no reference site's source, photography, or branding is copied.

## Tokens

| Role | Default | Use |
| --- | --- | --- |
| Paper | `#FAF8F3` | Page and header |
| Soft surface | `#E8DFD2` | Editorial panels and image fallback |
| Ink | `#382A22` | Main text |
| Accent | `#641C2C` | Buttons, announcement bar, prices, focus |
| Border | `#E2D7C8` | Dividers and cards |

Paper, soft surface, and accent use the Store's saved Vastra colors. Juice keeps its own palette and campaign images. All themes' visuals are held in the same Store scoped draft, so switching themes preserves each visual set.

## Typography and layout

- Headings use an editorial serif stack; body and navigation use the bundled Inter variable font.
- Section headings stay around 31–43 px on desktop. The hero headline stays around 42–64 px. Body copy uses 15–16 px with comfortable line height.
- The campaign hero uses an original dark architectural image with white text on the left. On mobile, text sits over a stronger dark fade at the bottom.
- Category and product grids use compact 4:5 image frames. Product cards have 9 px corners, restrained borders and shadows, and show the Store's actual catalog images and prices.
- Buttons remain restrained and rectangular with small corner radii, visible keyboard focus, and at least 44 px touch targets.
- Reduced motion disables hover transitions.

## Content and feature rules

- Brand name/logo, hero text, eight theme-specific campaign images, editorial copy, colors, featured products, and contact details come from existing Store settings and the Store scoped homepage draft.
- Category, fabric, and occasion labels appear only when product names indicate matching stock. Selection filters the visible product list.
- The information strip states only facts backed by the current Store catalog and contact details. It does not promise shipping, returns, payment options, or craft provenance.
- Search filters the loaded homepage products. The page does not claim to offer checkout, wishlist, accounts, product detail, newsletter signup, or Store location until those features and data exist.
- The generated images in `public/storefront/vastra`, including `hero-heritage.png`, are demonstration campaign assets. Store owners should replace them with licensed, Store specific photography before a public launch. Generated imagery must not be used to claim a real manufacturing process or location.

## Responsive acceptance

Review at 375 px, 768 px, and 1440 px. The page must have no horizontal overflow, readable text over photography, functioning keyboard navigation, correctly sized product images, and no false links or unavailable shopping actions.

## Shared collections and navigation

Collections and Navigation use existing dashboard controls. Four themes consume
the same Store menus, collection content and footer settings while retaining
their palette, typography and corner radius. Catalog and contacts keep their
existing authoritative records.
# About Us

The first Store page uses a restrained introduction, optional banner, ordered
story/craft/values/founder/CTA sections and the active theme's shared shell.
Theme variables control font, palette and corner radius; merchant content is
stored once. Empty optional sections and unavailable contact CTAs stay hidden.
The Pages editor follows existing Store settings, uploads, loading and toasts.

