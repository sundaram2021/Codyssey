import Examples from "../../components/Examples"

export default async function Gallery({ searchParams }: { searchParams: Promise<{ film?: string }> }) {
  const { film } = await searchParams
  return <Examples key={film} initial={film} />
}
