import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// No incremental cache: every page here is dynamic, and R2 isn't needed on the free plan.
export default defineCloudflareConfig({});
