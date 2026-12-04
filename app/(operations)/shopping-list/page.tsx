import { getIngredientsForInventory, getUnresolvedShortageReports } from '@/lib/db/queries'
import { ShoppingListPageClient } from './shopping-list-page-client'

export default async function ShoppingListPage() {
  const [ingredients, shortageReports] = await Promise.all([
    getIngredientsForInventory(),
    getUnresolvedShortageReports(),
  ])

  return <ShoppingListPageClient ingredients={ingredients} shortageReports={shortageReports} />
}
