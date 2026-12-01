export {
  ASSET_CATEGORIES,
  MAX_ASSET_LINKS,
  assetLinkInputSchema,
  normalizeAssetLinks,
  createWorkspaceAssetSchema,
  updateWorkspaceAssetSchema,
  listWorkspaceAssetsQuerySchema,
  type AssetCategory,
  type AssetLinkItem,
  type CreateWorkspaceAssetInput,
  type UpdateWorkspaceAssetInput,
  type ListWorkspaceAssetsQuery,
} from "./schemas/asset.schema";

export {
  listWorkspaceAssets,
  createWorkspaceAsset,
  updateWorkspaceAsset,
  deleteWorkspaceAsset,
  type WorkspaceAssetItem,
} from "./services/asset.service";
