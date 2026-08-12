import { createFileRoute } from "@tanstack/react-router"

import { HomePageView } from "@/features/home"

export const Route = createFileRoute("/_authenticated/")({
  component: HomeRoute,
})

function HomeRoute() {
  return <HomePageView />
}
