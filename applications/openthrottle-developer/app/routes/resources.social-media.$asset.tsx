import { getRequestAuthToken } from '@openthrottle/react-router-graphql';

import type { Route } from '@/app/routes/+types/resources.social-media.$asset';
import { serveSocialMediaAsset } from '~/routing/plans/utils/social-media-asset.server';

/**
 * @description Resource route behind the task page's post review — `GET /resources/social-media/:asset`,
 * where `:asset` is `<specHash>.<png|jpg|jpeg|mp4>`. It serves the picture or clip
 * `social:media-render` wrote to `~/.openthrottle/social-media`, with `Range` support so a
 * browser can seek a clip. The name is validated and rebuilt (64 lowercase hex characters plus an
 * allow-listed extension), so no path reaches the filesystem. A missing session is 401, a bad name
 * 400 and a file that is not on this machine 404.
 */
export const loader = async (args: Route.LoaderArgs): Promise<Response> => {
  const { params, request } = args;

  if (getRequestAuthToken(request) === null) {
    return new Response(null, { status: 401 });
  }

  return serveSocialMediaAsset({
    dir: undefined,
    name: params.asset,
    rangeHeader: request.headers.get('range'),
  });
};
