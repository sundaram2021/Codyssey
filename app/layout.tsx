import "@fontsource-variable/dm-sans"
import "@fontsource/instrument-serif"
import "./style.css"

export const metadata = {
  title: "Codyssey · Codebase walkthroughs",
  description: "Turn a public GitHub repository into a narrated video walkthrough.",
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
