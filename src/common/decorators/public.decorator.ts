import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

// Permite usar la ruta sin iniciar sesión. Todas las demás exigen un token.
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
