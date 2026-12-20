// spotify.js — calls to Spotify's actual Web API

export async function fetchCurrentUser(accessToken) {
    const response = await fetch('https://api.spotify.com/v1/me', {
        headers: { Authorization: 'Bearer ' + accessToken }
    });

    if (!response.ok) {
        throw new Error('Failed to fetch current user');
    }

    return response.json();
}

export async function fetchCurrentlyPlaying(accessToken) {
    const response = await fetch('https://api.spotify.com/v1/me/player/currently-playing', {
        headers: { Authorization: 'Bearer ' + accessToken }
    });

    if (response.status === 204) { // no song currently playing
        return null;
    }

    if (!response.ok) {
        const err = new Error('Failed to fetch current song');
        err.status = response.status;
        throw err;
    }

    return response.json();
}

export async function skipSong(accessToken) {
    const response = await fetch('https://api.spotify.com/v1/me/player/next', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + accessToken }
    });

    if (!response.ok) {
        const err = new Error('Failed to skip song');
        err.status = response.status
        throw err;
    }
}

export async function saveCurrentSong(accessToken, trackUri) {
    if (!trackUri) return false;
    
    const url = new URL('https://api.spotify.com/v1/me/library');
    url.searchParams.set('uris', trackUri)

    const response = await fetch(url, {
        method: 'PUT',
        headers: {
            Authorization: 'Bearer ' + accessToken,
        },
    });

    if (!response.ok) {
        const err = new Error('Failed to save song');
    }
}

export async function playSong(accessToken) { // can support offset/position_ms TODO
    const response = await fetch('https://api.spotify.com/v1/me/player/play', {
        method: 'PUT',
        headers: { Authorization: 'Bearer ' + accessToken }
    });

    if (!response.ok) {
        const err = new Error('Failed to play song');
        err.status = response.status
        throw err;
    }
}

export async function checkIfSaved(accessToken, trackUri) {
    if (!trackUri) return false;

    const url = new URL('https://api.spotify.com/v1/me/library/contains');
    url.searchParams.set('uris', trackUri);

    const response = await fetch(url, {
        method: 'GET',
        headers: {
            Authorization: 'Bearer ' + accessToken,
        },
    });

    if (!response.ok) {
        const err = new Error('Failed to check song library');
        err.status = response.status
        throw err;
    }

    const [isSaved] = await response.json();
    return Boolean(isSaved);
}

export async function pauseSong(accessToken) {
    const response = await fetch('https://api.spotify.com/v1/me/player/pause', {
        method: 'PUT',
        headers: { Authorization: 'Bearer ' + accessToken }
    });

    if (!response.ok) {
        const err = new Error('Failed to pause song');
        err.status = response.status
        throw err;
    }
}

export async function seekToPosition(accessToken, position_ms) {
    const response = await fetch(`https://api.spotify.com/v1/me/player/seek?position_ms=${position_ms}`, {
        method: 'PUT',
        headers: { Authorization: 'Bearer ' + accessToken }
    });

    if (!response.ok) {
        const err = new Error('Failed to seek song');
        err.status = response.status
        throw err;
    }
}