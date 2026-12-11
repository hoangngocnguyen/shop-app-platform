import FlashSaleCampaignWorkspace from "@/features/admin/flash-sale/components/campaigns/FlashSaleCampaignWorkspace";

export default async function FlashSaleCampaignDetailRoute({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = await params;
  const id = Number(campaignId);
  return <FlashSaleCampaignWorkspace initialCampaignId={Number.isInteger(id) && id > 0 ? id : undefined} />;
}
