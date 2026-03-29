import { backendRequest } from './backendClient';

export type CreateCharacterPayload = {
  from_task?: string | null;
  url?: string;
  timestamps: string;
};

export type CreateCharacterResponse = {
  id?: string;
  username?: string;
  profile_picture_url?: string;
  permalink?: string;
  code?: string;
  message?: string;
};

export const createCharacterAsset = (
  payload: CreateCharacterPayload,
  endpoint = '/api/characters',
) =>
  backendRequest<CreateCharacterResponse>(endpoint, {
    method: 'POST',
    body: payload,
  });
