import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
    let response = NextResponse.next({ request })

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        {
            cookies: {
                getAll: () => request.cookies.getAll(),
                setAll: (list, headers) => {
                    list.forEach(({ name, value }) => request.cookies.set(name, value))
                    response = NextResponse.next({ request })
                    list.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
                    Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v))
                },
            },
        }
    )

    const { data } = await supabase.auth.getClaims()
    const path = request.nextUrl.pathname
    const isDashboard = path.startsWith('/dashboard')
    const isAdmin = path.startsWith('/admin')

    if ((isDashboard || isAdmin) && !data?.claims) {
        const loginUrl = new URL('/login', request.url)
        loginUrl.searchParams.set('next', path)
        return NextResponse.redirect(loginUrl)
    }

    // Privileged /admin page access verifies live session validity via getUser()
    // so revoked or disabled sessions cannot bypass via cached JWT claims.
    // All future /api/admin/* handlers must still enforce requireAdmin().
    if (isAdmin && data?.claims?.sub) {
        const { data: userData, error: userError } = await supabase.auth.getUser()
        if (userError || !userData.user) {
            const loginUrl = new URL('/login', request.url)
            loginUrl.searchParams.set('next', path)
            return NextResponse.redirect(loginUrl)
        }

        const { data: profile, error: profileError } = await supabase
            .from('player_profiles')
            .select('role, is_guest')
            .eq('id', userData.user.id)
            .maybeSingle()

        if (profileError || !profile || profile.is_guest || profile.role !== 'admin') {
            return NextResponse.redirect(new URL('/dashboard', request.url))
        }
    }

    return response
}

export const config = {
    matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}