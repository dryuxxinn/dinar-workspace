export {
  ASSET_CATEGORIES,
  createWorkspaceAssetSchema,
  updateWorkspaceAssetSchema,
  listWorkspaceAssetsQuerySchema,
  type AssetCategory,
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
