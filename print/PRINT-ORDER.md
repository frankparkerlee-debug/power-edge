# Print order sheet

Send the printer the plain PDF (`name.pdf`). The `-proof.pdf` has trim, safe-area and die-cut guides drawn on it, for checking only. Every file includes 0.125 in bleed.

| Piece | File | Finished size | Sides | Stock | Notes |
|---|---|---|---|---|---|
| Door hanger | `door-hanger.pdf` | 4.25 x 11 in | 2 (front light for writing, back dark) | 14 pt **uncoated or matte** | The large standard size. 1.25 in hole, 1 in below top. Reps write on the front, so no gloss or UV coating: a ballpoint skips on it. |
| Door hanger, small | `door-hanger-3.5x8.5.pdf` | 3.5 x 8.5 in | 2, same art | 14 pt **uncoated or matte** | The other standard size, for vendors that only run 3.5 x 8.5. Same hole. |
| Appointment card | `appointment-card.pdf` | 3.5 x 2 in | 2 (front white, back dark) | 16 pt **uncoated or matte** | Setter writes day, window, inspector and their own name on the white side. |
| Yard sign | `yard-sign-24x18.pdf` | 24 x 18 in | 1 | 4 mm corrugated plastic | H-stake. Goes in the yard of a finished job, with the owner's OK. |
| Banner | `banner-72x36.pdf` | 6 x 3 ft | 1 | 13 oz vinyl | Hemmed, grommets in the corners and every 2 ft. |

## Where to send the door hanger (checked 12/11/2026)

**First choice: NextDayFlyers**, [4.25 x 11 door hangers](https://www.nextdayflyers.com/door-hanger-printing/45x11-door-hangers.php). Upload `door-hanger.pdf` and pick: 4.25" x 11", 16 pt cardstock (14 pt also fine), coating **Uncoated Both Sides** (Matte Both Sides is the fallback; never gloss or UV on the front, reps write on it), full color both sides, doorknob hole included. Turnaround: 3 business days standard, next business day with a press-ready file and payment by 6 pm PT, same-day if in by 10 am. Their FAQ quotes 17 cents each at 1,000 and 31 cents at 500 for 14 pt with UV; uncoated prices in the configurator, shipping extra. The file needs no changes: PDF, CMYK, 300 dpi, 0.125 in bleed is what they ask for.

**Backup: Printing for Less**, [door hangers](https://www.printingforless.com/Door-Hanger-Printing.html). Carries 4.25 x 11 on 100# Uncoated Cover 14 pt, 5 business day production, rush available, quote by phone (800-930-2423) or the online quote form; no prices shown online.

**Not 4OVER4** for this piece: its door hangers come only on gloss UV stock.

Neither vendor publishes the hole diameter; the art clears a 1.25 or 1.375 in die either way. Order 500 while the back photo is the placeholder, 1,000 once a real job photo is in.

## Door hanger: sizes and what "print ready" means here

Door hangers come in two standard sizes and the art is built at both: **4.25 x 11 in** (PrintingForLess "large", 4over4) and **3.5 x 8.5 in** (PrintingForLess "small", UPrinting, 4over4). UPrinting also sells a 4 x 11; do not send the 4.25 file for it. Every vendor checked wants 0.125 in bleed, text at least 0.125 to 0.25 in inside the trim, a PDF, CMYK, 300 dpi or better, and nothing in the hang-hole area. None of them publish the hole diameter on the template page; the front keeps the top 1.9 in clear of everything but the dark field, and the back has only the photo there, so any standard die (1.25 or 1.375 in hole, slit or no slit) clears the logo and the type. Ask the vendor for its die line if a proof shows the hole touching the logo.

The print PDFs are **PDF/X-3:2002**: colors converted to CMYK (SWOP output intent), text converted to outlines, the logo flattened at 1200 ppi, trim box and bleed box set, no crop marks, no die line. The lime and green are outside the CMYK gamut and print duller than the screen preview; that is expected and the same at every vendor. Fonts are not an issue because there are none left in the file. If a vendor's preflight wants a plain PDF or RGB, the same file still works.

The door hanger's back carries the ladder-against-the-eave image from the November Instagram set, kept in `photos/source/ladder.jpg` and composed by `src/build.py` into `photos/back.jpg`: cropped and flipped so the ladder climbs the right edge and the hang hole punches sky, toned toward the ink palette, shaded at the top and faded into the ink at the bottom. It bleeds off the top, so the hole is punched through sky only. Source resolution is 240 ppi at 4.25 in (288 at 3.5 in); fine for a toned, soft image, and vendors flag nothing below 200. It is a generated atmospheric image, not a job photo, and it is a **placeholder**: drop a real PowerEdge job photo (landscape, 1,200 px wide or more) in as `photos/source/ladder.jpg`, adjust `PHOTO_CROP` and `PHOTO_FLIP` in `src/build.py`, and rebuild before a large run. The front has no photo on purpose: the rep writes the storm date, the reported hail size, their name and the visit on it, so keep the stock uncoated.

QR codes: the door hanger goes to poweredgetx.com/free-inspection (books the inspection directly) tagged utm_source=doorhanger, utm_medium=qr, utm_campaign=hanger, which the booking widget records with the appointment. The yard sign and banner go to poweredgetx.com/roof-claim-check, each tagged with its own source, so scans show up separately in analytics. The URLs live at the top of `src/build.py`.

## Changing a piece

The artwork is built from `src/`: edit the `.html`, then run

```
python3 print/src/build.py              # all pieces
python3 print/src/build.py door-hanger  # one piece (door-hanger-3.5x8.5 is the small size)
```

That regenerates the PDFs and the preview PNGs. Needs Google Chrome, Node 22+ and the Python packages `qrcode` and `Pillow`. The PDF/X-3 step uses macOS and the Xcode command line tools (`src/pdfx3.swift` + `src/pdfx3.qfilter`); without them the build keeps Chrome's RGB PDF and says so in its output.

## Rules every piece follows

- Never "licensed". Texas does not license roofers. Say insured, and $2M liability.
- No deductible financing on anything a rep hands out unasked. It is on the website; at the door it comes up only after the homeowner says the deductible is the problem.
- No promise about a claim outcome ("a new roof for just your deductible").
- No em dashes.
