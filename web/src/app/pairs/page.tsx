import type { Metadata } from "next";
import View from "./view";

export const metadata: Metadata = { title: "Pair explorer" };
export default function Page() { return <View />; }
