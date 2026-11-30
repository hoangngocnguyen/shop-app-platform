import FlashSaleCampaignWorkspace from "@/features/flash-sale/components/admin/campaigns/FlashSaleCampaignWorkspace";

export default async function FlashSaleCampaignDetailRoute({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = await params;
  const id = Number(campaignId);
  return <FlashSaleCampaignWorkspace initialCampaignId={Number.isInteger(id) && id > 0 ? id : undefined} />;
}
