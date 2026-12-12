// Print PDF: apply a Quartz PDF/X-3 filter (CMYK, outlined text, SWOP output
// intent) and set the trim box inset by the bleed so the printer's preflight
// sees trim and bleed. Needs only macOS and the Xcode command line tools.
//
//   pdfx3 filter.qfilter in.pdf out.pdf bleed_pt
import Foundation
import Quartz

let args = CommandLine.arguments
guard args.count == 5, let bleed = Double(args[4]) else {
  fputs("usage: pdfx3 filter.qfilter in.pdf out.pdf bleed_pt\n", stderr); exit(2)
}
guard let filter = QuartzFilter(url: URL(fileURLWithPath: args[1])) else { fputs("filter not found\n", stderr); exit(1) }
guard let doc = PDFDocument(url: URL(fileURLWithPath: args[2])) else { fputs("cannot open input\n", stderr); exit(1) }
for i in 0..<doc.pageCount {
  guard let page = doc.page(at: i) else { continue }
  let media = page.bounds(for: .mediaBox)
  page.setBounds(media, for: .bleedBox)
  page.setBounds(media.insetBy(dx: bleed, dy: bleed), for: .trimBox)
}
let ok = doc.write(to: URL(fileURLWithPath: args[3]), withOptions: [PDFDocumentWriteOption(rawValue: "QuartzFilter"): filter])
exit(ok ? 0 : 1)
