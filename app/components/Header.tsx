'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { EVENTO_CHAT_LEIDO, contarNoLeidos } from '@/lib/chat'
import { EVENTO_NOTIF_LEIDAS, contarNotificaciones } from '@/lib/notificaciones'
import Campanita from './Campanita'
import styles from './Header.module.css'

type UserInfo = {
  id: string
  nombre: string | null
  username: string | null
  avatar_url: string | null
  tienePerfil: boolean
  esAdmin: boolean   // is_admin o acceso_panel, como "Panel Admin" en el menú de la app
}

export default function Header({ darkLinks = false }: { darkLinks?: boolean }) {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [user, setUser] = useState<UserInfo | null>(null)
  const [noLeidos, setNoLeidos] = useState(0)
  const [avisosNuevos, setAvisosNuevos] = useState(0)
  const [sesion, setSesion] = useState<string | null>(null)   // null: todavía no se sabe; '': sin sesión; o el id
  const [torneos, setTorneos] = useState(false)           // si se muestra el link de Torneos
  const userId = user?.id

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(async ({ data: { user: u } }) => {
      setSesion(u?.id ?? '')
      if (!u) return
      const { data: perfil } = await supabase
        .from('perfiles')
        .select('id, nombre, username, avatar_url, is_admin, acceso_panel')
        .eq('id', u.id)
        .maybeSingle()
      // Cuenta sin perfil todavía (registrada en la web): igual se muestra el menú para que pueda completarlo
      setUser(perfil
        ? {
            id: perfil.id,
            nombre: perfil.nombre,
            username: perfil.username,
            avatar_url: perfil.avatar_url,
            tienePerfil: true,
            esAdmin: !!(perfil.is_admin || perfil.acceso_panel),
          }
        : { id: u.id, nombre: u.user_metadata?.nombre_completo ?? null, username: null, avatar_url: null, tienePerfil: false, esAdmin: false })
    })
  }, [])

  // El link de Torneos aparece cuando la llave de la base se los deja ver a quien mira (supabase/torneos.sql): con la
  // llave apagada, a nadie; en prueba, a las cuentas elegidas; abierta, a todos. Se pregunta una vez cada 10 minutos
  // por pestaña y por cuenta, cuando ya se sabe si hay sesión
  useEffect(() => {
    if (sesion === null) return
    const clave = 'fut_torneos'
    try {
      const [visible, hasta, quien] = (sessionStorage.getItem(clave) ?? '').split(':')
      if (Number(hasta) > Date.now() && quien === sesion) {
        setTorneos(visible === '1')
        return
      }
    } catch {}
    let vigente = true
    createClient().rpc('estado_torneos').then(({ data }) => {
      if (!vigente) return
      const visible = !!(data as { visible?: boolean } | null)?.visible
      setTorneos(visible)
      try { sessionStorage.setItem(clave, `${visible ? 1 : 0}:${Date.now() + 600000}:${sesion}`) } catch {}
    })
    return () => { vigente = false }
  }, [sesion])

  // Globito del chat: mensajes sin leer cada 15 s, como en la app, y al momento cuando el chat los marca leídos
  useEffect(() => {
    if (!userId) return
    const supabase = createClient()
    let vigente = true
    const cargar = () => {
      contarNoLeidos(supabase, userId).then(n => { if (vigente) setNoLeidos(n) }).catch(() => {})
    }
    cargar()
    const intervalo = setInterval(cargar, 15000)
    window.addEventListener(EVENTO_CHAT_LEIDO, cargar)
    return () => {
      vigente = false
      clearInterval(intervalo)
      window.removeEventListener(EVENTO_CHAT_LEIDO, cargar)
    }
  }, [userId])

  // Campanita: avisos de la web sin leer cada 30 s, como en la app, y al momento cuando la página los marca leídos
  useEffect(() => {
    if (!userId) return
    const supabase = createClient()
    let vigente = true
    const cargar = () => {
      contarNotificaciones(supabase, userId).then(n => { if (vigente) setAvisosNuevos(n) }).catch(() => {})
    }
    cargar()
    const intervalo = setInterval(cargar, 30000)
    window.addEventListener(EVENTO_NOTIF_LEIDAS, cargar)
    return () => {
      vigente = false
      clearInterval(intervalo)
      window.removeEventListener(EVENTO_NOTIF_LEIDAS, cargar)
    }
  }, [userId])

  const cerrarSesion = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    try { sessionStorage.removeItem('fut_torneos') } catch {}
    setTorneos(false)
    setUser(null)
    setOpen(false)
  }

  // Chat, campanita y foto van en dos lugares: en la barra de la compu y, en el celular, en la barra y en el menú
  const chat = (className: string) => (
    <Link href="/chat" className={className} aria-label="Mensajes" title="Mensajes" onClick={() => setOpen(false)}>
      <span className={styles.chatIcono} />
      {noLeidos > 0 && <span className={styles.chatBadge}>{noLeidos > 9 ? '9+' : noLeidos}</span>}
    </Link>
  )
  // La campanita abre su desplegable con los últimos avisos (Campanita.tsx); el botón se ve como el del chat
  const campana = (id: string, className?: string) => (
    <Campanita
      userId={id}
      sinLeer={avisosNuevos}
      className={className}
      clases={{ boton: styles.chatBtn, icono: styles.campanaIcono, numero: styles.chatBadge }}
      onAbrir={() => setOpen(false)}
    />
  )
  const avatar = user && (user.avatar_url ? (
    <Image
      src={user.avatar_url}
      alt={user.nombre ?? ''}
      width={32}
      height={32}
      className={styles.userAvatar}
      unoptimized
    />
  ) : (
    <span className={styles.userAvatarPh}>
      {user.nombre?.charAt(0)?.toUpperCase() ?? '?'}
    </span>
  ))

  return (
    <header className={`${styles.header} ${scrolled ? styles.headerScrolled : ''} ${darkLinks && !scrolled ? styles.headerDarkLinks : ''}`}>
      <div className={styles.inner}>
        <Link href="/" className={styles.logo}>
          <Image
            src="/logo.webp"
            alt="Futboleros"
            width={155}
            height={169}
            priority
            className={`${styles.logoShield} ${scrolled ? styles.logoHidden : styles.logoVisible}`}
          />
          <Image
            src="/logoFoot2.webp"
            alt="Futboleros"
            width={180}
            height={48}
            priority
            className={`${styles.logoTipo} ${scrolled ? styles.logoVisible : styles.logoHidden}`}
          />
        </Link>

        <nav className={`${styles.nav} ${open ? styles.navOpen : ''}`}>
          <Link href="/jugadores" className={styles.navLink} onClick={() => setOpen(false)}>Jugadores</Link>
          <Link href="/grupos" className={styles.navLink} onClick={() => setOpen(false)}>Grupos</Link>
          {torneos && <Link href="/torneos" className={styles.navLink} onClick={() => setOpen(false)}>Torneos</Link>}
          <Link href="/novedades" className={styles.navLink} onClick={() => setOpen(false)}>Novedades</Link>
          <Link href="/plan10" className={styles.navLink} onClick={() => setOpen(false)}>Plan 10</Link>

          {/* Celular: la cuenta va al final del menú, porque en la barra no entra */}
          <div className={styles.navCuenta}>
            {user ? (
              <>
                <div className={styles.navUsuario}>
                  {avatar}
                  <span className={styles.userNombre}>{user.nombre?.split(' ')[0]}</span>
                </div>
                {user.tienePerfil && (
                  <Link href={`/jugadores/${user.username ?? user.id}`} className={styles.navLink} onClick={() => setOpen(false)}>
                    Perfil
                  </Link>
                )}
                <Link href="/editar-perfil" className={styles.navLink} onClick={() => setOpen(false)}>Editar perfil</Link>
                {user.esAdmin && (
                  <Link href="/admin" className={styles.navLink} onClick={() => setOpen(false)}>Panel admin</Link>
                )}
                <button className={styles.navLink} onClick={cerrarSesion}>Cerrar sesión</button>
              </>
            ) : (
              <div className={styles.navBotones}>
                <Link href="/login" className={styles.btnSecondary} onClick={() => setOpen(false)}>Ingresar</Link>
                <Link href="/registro" className={styles.btnPrimary} onClick={() => setOpen(false)}>Registrarse</Link>
              </div>
            )}
          </div>
        </nav>

        <div className={styles.actions}>
          {user && chat(styles.chatBtn)}
          {user && campana(user.id)}
          {user ? (
            <div className={styles.userMenu}>
              <div className={styles.userChip}>
                {avatar}
                <span className={styles.userNombre}>{user.nombre?.split(' ')[0]}</span>
              </div>
              <div className={styles.userDropdown}>
                <div className={styles.userDropdownInner}>
                  {user.tienePerfil && (
                    <Link
                      href={`/jugadores/${user.username ?? user.id}`}
                      className={styles.dropdownItem}
                      onClick={() => setOpen(false)}
                    >
                      Perfil
                    </Link>
                  )}
                  <Link href="/editar-perfil" className={styles.dropdownItem} onClick={() => setOpen(false)}>
                    Editar perfil
                  </Link>
                  {/* Solo para las cuentas con acceso al panel; el panel igual lo controla en el servidor */}
                  {user.esAdmin && (
                    <Link href="/admin" className={styles.dropdownItem} onClick={() => setOpen(false)}>
                      Panel admin
                    </Link>
                  )}
                  <button className={styles.dropdownItem} onClick={cerrarSesion}>
                    Cerrar sesión
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <Link href="/login" className={styles.btnSecondary}>Ingresar</Link>
              <Link href="/registro" className={styles.btnPrimary}>Registrarse</Link>
            </>
          )}
        </div>

        {user && chat(`${styles.chatBtn} ${styles.chatMovil}`)}
        {user && campana(user.id, styles.campanaMovil)}

        <button
          className={styles.hamburger}
          onClick={() => setOpen(o => !o)}
          aria-label="Menú"
          aria-expanded={open}
        >
          <span /><span /><span />
        </button>
      </div>
    </header>
  )
}
