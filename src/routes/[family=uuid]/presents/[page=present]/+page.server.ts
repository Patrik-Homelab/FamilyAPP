import { getCookieData } from '$/lib/server/functions';
import { conn } from '$/lib/server/variables';
import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load = (async ({ params, cookies, parent }) => {
    const parentData = await parent();

    const userData = getCookieData(cookies);

    if (!userData.logged) {
        redirect(302, '/');
    }

    let query = conn
        .selectFrom('present')
        .selectAll()
        .where('family_id', '=', userData.data.family_id);

    if (params.page === 'mine') {
        query = query
            .where('user_id', '=', userData.data.id)
            .where((eb) =>
                eb.or([
                    eb('created_by', 'is', null),
                    eb('created_by', '=', userData.data.id)
                ])
            );
    } else if (params.page === 'for-others') {
        query = query
            .where('user_id', '!=', userData.data.id)
            .where((eb) =>
                eb.or([
                    eb('reserved_id', '=', userData.data.id),
                    eb('created_by', '=', userData.data.id)
                ])
            );
    } else {
        query = query.where('user_id', '!=', userData.data.id).where('state', '!=', 2);
    }

    const data = await query.orderBy('state', 'asc').orderBy('id', 'desc').execute();

    return {
        data,
        users: parentData.users
    };
}) satisfies PageServerLoad;
