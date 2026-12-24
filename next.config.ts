import type { NextConfig } from "next";

// A static site for now. Remove `output` when you add the small server that keeps the AI key private.
const config: NextConfig = { output: "export", images: { unoptimized: true } };
export default config;
