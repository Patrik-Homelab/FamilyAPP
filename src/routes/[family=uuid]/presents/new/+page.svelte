<script lang="ts">
    import { Button, Entry, FileSelect, Input, Select } from '$/components/form';
    import Title from '$/components/headers/Title.svelte';
    import Icon from '$/components/Icon.svelte';
    import { API } from '$/lib/api';
    import { extractError } from '$/lib/errors';
    import { formatUser, SwalAlert } from '$/lib/functions';
    import { getState } from '$/lib/state.svelte';
    import { goto } from '$app/navigation';
    import { page } from '$app/state';
    import type { Snapshot } from '@sveltejs/kit';
    import type { PageData } from './$types';

    const { data: pageData }: { data: PageData } = $props();

    const _state = getState();
    const userState = _state.userState;

    const otherUsers = $derived(
        userState.logged
            ? pageData.users.filter((user) => user.id !== userState.data.id)
            : pageData.users
    );

    const getInitialForUser = (): number | null => {
        const param = page.url.searchParams.get('for');
        if (!param) return null;
        if (param === 'other') {
            return otherUsers.length > 0 ? otherUsers[0].id : null;
        }
        const parsed = parseInt(param);
        if (!isNaN(parsed) && otherUsers.some((u) => u.id === parsed)) {
            return parsed;
        }
        return null;
    };

    const fields = [
        'forUser',
        'bought',
        'name',
        'description',
        'link',
        'price',
        'image'
    ] as const;
    const defaultValues = [
        getInitialForUser(),
        true,
        '',
        '',
        '',
        0,
        [] as (File | null)[]
    ] as const;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    type Indices<T extends readonly any[]> = Exclude<keyof T, keyof []>;

    type DataType = {
        [Index in Indices<typeof fields> as (typeof fields)[Index]]: {
            value: (typeof defaultValues)[Index];
            error?: string;
        };
    };
    let data = $state(
        Object.fromEntries(
            fields.map((item, idx) => [item, { value: defaultValues[idx] }])
        ) as DataType
    );

    const handle = async () => {
        Object.values(data).forEach((item) => (item.error = undefined));

        if (data.name.value == '') {
            data.name.error = 'Zadej prosím název';
        }

        if (data.price.value <= 0) {
            data.price.error = 'Zadej prosím platnou cenu';
        }

        const files = data.image.value.filter((file) => file !== null);

        if (files.length > 1) {
            data.image.error = 'Vyber prosím jen jeden obrázek';
        }

        if (Object.values(data).some((item) => item.error !== undefined)) {
            return;
        }

        const formData = new FormData();
        if (data.forUser.value !== null) {
            formData.set('user_id', data.forUser.value.toString());
            formData.set('bought', data.bought.value ? '1' : '0');
        }
        formData.set('name', data.name.value);
        formData.set('description', data.description.value);
        formData.set('link', data.link.value);
        formData.set('price', data.price.value.toString());
        if (files.length == 1) {
            formData.set('image', files[0]);
        }

        const response = await API.presents.PUT(formData);

        if (!response.status) {
            SwalAlert({
                icon: 'error',
                title: extractError(response.message)
            });
            return;
        }

        SwalAlert({
            icon: 'success',
            title: 'Dárek byl úspěšně přidán'
        });

        goto(
            data.forUser.value !== null
                ? `/${page.params.family}/presents/for-others`
                : `/${page.params.family}/presents/mine`
        );
    };

    export const snapshot = {
        capture: () => {
            return data;
        },
        restore: (value) => {
            data = {
                ...value,
                image: {
                    value: []
                }
            };
        }
    } satisfies Snapshot<Omit<DataType, 'image'>>;
</script>

<div class="mx-auto flex w-full max-w-lg flex-1 flex-col gap-4 py-4">
    <button
        type="button"
        onclick={() =>
            goto(
                page.url.searchParams.has('for')
                    ? `/${page.params.family}/presents/for-others`
                    : `/${page.params.family}/presents/mine`
            )}
        class="text-text/75 hover:text-text bg-secondary/70 inline-flex w-max cursor-pointer items-center gap-2 rounded-xl border border-white/10 px-3 py-1.5 text-sm font-semibold transition-colors"
    >
        <Icon name="bi-arrow-return-left" />
        <span
            >{page.url.searchParams.has('for')
                ? 'Zpět na kupované dárky'
                : 'Zpět na moje dárky'}</span
        >
    </button>

    <section
        class="bg-secondary/90 flex flex-col gap-4 rounded-2xl border border-white/10 p-6 shadow-xl"
    >
        <Title class="text-xl lg:text-2xl">Nový dárek</Title>
        <Entry id="forUser" label="Pro koho" error={data.forUser.error}>
            <Select
                id="forUser"
                bind:value={data.forUser.value}
                invalid={data.forUser.error}
            >
                <option value={null}>Pro mě (moje přání)</option>
                {#each otherUsers as user (user.id)}
                    <option value={user.id}>{formatUser(user)}</option>
                {/each}
            </Select>
        </Entry>
        {#if data.forUser.value !== null}
            {@const recipient = otherUsers.find((u) => u.id === data.forUser.value)}
            <label class="flex cursor-pointer items-center gap-2 text-base font-semibold">
                <input
                    type="checkbox"
                    bind:checked={data.bought.value}
                    class="h-4 w-4 accent-emerald-500"
                />
                Již koupeno
            </label>
            {#if recipient}
                <p class="text-text/60 text-xs">
                    Tento dárek uvidí ostatní členové rodiny, ale {formatUser(recipient)}
                    ho neuvidí.
                </p>
            {/if}
        {/if}
        <Entry id="name" label="Název" error={data.name.error}>
            <Input id="name" bind:value={data.name.value} invalid={data.name.error} />
        </Entry>
        <Entry
            id="description"
            label="Popis"
            note="(nepovinné)"
            error={data.description.error}
        >
            <Input
                id="description"
                bind:value={data.description.value}
                invalid={data.description.error}
            />
        </Entry>
        <Entry id="link" label="Odkaz" note="(nepovinné)" error={data.link.error}>
            <Input id="link" bind:value={data.link.value} invalid={data.link.error} />
        </Entry>
        <Entry id="price" label="Cena" error={data.price.error}>
            <Input
                id="price"
                type="number"
                step={0.00001}
                bind:value={data.price.value}
                invalid={data.price.error}
            />
        </Entry>
        <Entry id="image" label="Obrázek" note="(nepovinné)" error={data.image.error}>
            <FileSelect
                id="image"
                bind:value={data.image.value}
                accept="image/png, image/jpg, image/jpeg"
            />
        </Entry>

        <Button onclick={handle}>Přidat dárek</Button>
    </section>
</div>
