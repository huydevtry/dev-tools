import type { ComponentType, LazyExoticComponent } from 'react';
import type { LucideIcon } from 'lucide-react';

export type ToolCategoryId =
  | 'data'
  | 'encoding'
  | 'text'
  | 'generators'
  | 'security'
  | 'web';

export interface ToolCategoryMeta {
  id: ToolCategoryId;
  label: string;
  description: string;
}

export interface ToolComponentProps {
  /** Optional subpath or route parameter (e.g., shareId for /s/:id) */
  routeParam?: string;
}

export interface ToolDefinition {
  id: string;
  name: string;
  shortName?: string;
  description: string;
  category: ToolCategoryId;
  keywords: string[];
  icon: LucideIcon;
  badge?: 'new' | 'beta' | 'popular';
  component: LazyExoticComponent<ComponentType<ToolComponentProps>>;
}
