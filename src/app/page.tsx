import { redirect } from "next/navigation"

// Root page redirects to the dashboard home
export default function RootPage() {
    redirect("/home")
}
