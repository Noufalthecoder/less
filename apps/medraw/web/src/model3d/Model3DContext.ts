import { createContext } from 'react';
import type { ModelCameraPresence } from './cameraPresence';
import type { Model3DData } from './data';

export interface Model3DServices {
  cameras: ModelCameraPresence | null;
  userId: string;
  canEdit: boolean;
  /** Writes new model data into the element as one undoable step; synced to everyone through Yjs. */
  updateModel(elementId: string, change: (data: Model3DData) => Model3DData): void;
}

export const Model3DContext = createContext<Model3DServices>({
  cameras: null,
  userId: '',
  canEdit: false,
  updateModel: () => undefined,
});
