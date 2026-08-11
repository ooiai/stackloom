import { createFileRoute } from "@tanstack/react-router"
import { MembersPageView, useMembersController } from "@/features/tenant-membership"
export const Route = createFileRoute("/_member/member")({ component: MembersRoute })
function MembersRoute() { return <MembersPageView {...useMembersController()} /> }
