'use client'

import { useEffect, useState, useRef } from 'react'
import { supabase, Contact, Message } from '@/lib/supabase'

export default function Dashboard() {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [selected, setSelected] = useState<Contact | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const [search, setSearch] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from('contacts')
        .select('*')
        .order('last_message_at', { ascending: false })
      if (data) setContacts(data)
    }
    load()

    const channel = supabase.channel('contacts-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'contacts' }, () => load())
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [])

  useEffect(() => {
    if (!selected) return

    const load = async () => {
      const { data } = await supabase
        .from('messages')
        .select('*')
        .eq('contact_id', selected.id)
        .order('created_at', { ascending: true })
      if (data) setMessages(data)
      await supabase.from('contacts').update({ unread_count: 0 }).eq('id', selected.id)
      setContacts(prev => prev.map(c => c.id === selected.id ? { ...c, unread_count: 0 } : c))
    }
    load()

    const channel = supabase.channel(`messages-${selected.id}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'messages',
        filter: `contact_id=eq.${selected.id}`
      }, (payload) => {
        setMessages(prev => [...prev, payload.new as Message])
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [selected])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendReply = async () => {
    if (!reply.trim() || !selected || sending) return
    setSending(true)
    const text = reply.trim()
    setReply('')

    const optimistic: Message = {
      id: 'temp-' + Date.now(),
      contact_id: selected.id,
      direction: 'outbound',
      body: text,
      status: 'sending',
      created_at: new Date().toISOString(),
    }
    setMessages(prev => [...prev, optimistic])

    const res = await fetch('/api/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: selected.id, message: text }),
    })

    if (!res.ok) {
      setMessages(prev => prev.filter(m => m.id !== optimistic.id))
      alert('Failed to send message')
    }
    setSending(false)
  }

  const filteredContacts = contacts.filter(c =>
    (c.name || c.id).toLowerCase().includes(search.toLowerCase())
  )

  const formatTime = (iso: string) => {
    const d = new Date(iso)
    const now = new Date()
    const diff = now.getTime() - d.getTime()
    if (diff < 86400000) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    return d.toLocaleDateString([], { day: '2-digit', month: 'short' })
  }

  // On mobile: show sidebar if no chat selected, show chat if selected
  const showSidebar = !selected
  const showChat = !!selected

  return (
    <div className="flex h-screen bg-[#0a0f0d] text-white overflow-hidden" style={{ fontFamily: "'DM Sans', sans-serif" }}>

      {/* Sidebar — full screen on mobile when no chat selected */}
      <div className={`
        flex flex-col border-r border-white/5 bg-[#0f1612]
        ${showSidebar ? 'flex' : 'hidden'}
        w-full md:flex md:w-[360px] md:min-w-[300px]
      `}>
        <div className="px-5 py-4 border-b border-white/5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-emerald-500/20 flex items-center justify-center">
            <svg className="w-5 h-5 text-emerald-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
              <path d="M12 0C5.373 0 0 5.373 0 12c0 2.115.549 4.103 1.508 5.833L0 24l6.334-1.459A11.953 11.953 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.885 0-3.647-.49-5.178-1.346l-.371-.214-3.762.866.898-3.651-.233-.384A9.944 9.944 0 012 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/>
            </svg>
          </div>
          <div>
            <h1 className="font-semibold text-sm text-white">WhatsApp Inbox</h1>
            <p className="text-xs text-white/30">Next Scholar Summit</p>
          </div>
        </div>

        <div className="px-4 py-3 border-b border-white/5">
          <input
            type="text"
            placeholder="Search conversations..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full bg-white/5 rounded-xl px-4 py-2.5 text-sm text-white placeholder-white/20 outline-none focus:ring-1 focus:ring-emerald-500/40 transition"
          />
        </div>

        <div className="flex-1 overflow-y-auto">
          {filteredContacts.length === 0 && (
            <div className="flex flex-col items-center justify-center h-40 text-white/20 text-sm gap-2">
              <span>No conversations yet</span>
              <span className="text-xs">Messages will appear here</span>
            </div>
          )}
          {filteredContacts.map(contact => (
            <button
              key={contact.id}
              onClick={() => setSelected(contact)}
              className={`w-full flex items-center gap-3 px-4 py-3.5 hover:bg-white/5 active:bg-white/10 transition text-left border-b border-white/[0.03] ${selected?.id === contact.id ? 'bg-emerald-500/10 border-l-2 border-l-emerald-500' : ''}`}
            >
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-emerald-500/30 to-teal-600/30 flex items-center justify-center shrink-0 text-emerald-300 font-semibold text-base">
                {(contact.name || contact.id)[0].toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-baseline">
                  <span className="text-sm font-medium text-white truncate">{contact.name || contact.id}</span>
                  <span className="text-[11px] text-white/25 shrink-0 ml-2">{formatTime(contact.last_message_at)}</span>
                </div>
                <div className="flex justify-between items-center mt-0.5">
                  <span className="text-xs text-white/30 truncate">{contact.last_message || '—'}</span>
                  {contact.unread_count > 0 && (
                    <span className="ml-2 bg-emerald-500 text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center shrink-0">
                      {contact.unread_count}
                    </span>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Chat Area — full screen on mobile when chat selected */}
      {showChat && (
        <div className="flex-1 flex flex-col min-w-0 w-full">
          {/* Chat header with back button on mobile */}
          <div className="px-4 py-3 border-b border-white/5 bg-[#0f1612] flex items-center gap-3">
            <button
              onClick={() => setSelected(null)}
              className="md:hidden w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center transition shrink-0"
            >
              <svg className="w-5 h-5 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-500/30 to-teal-600/30 flex items-center justify-center text-emerald-300 font-semibold text-sm shrink-0">
              {(selected.name || selected.id)[0].toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{selected.name || selected.id}</p>
              <p className="text-xs text-white/30 truncate">{selected.id}</p>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2"
            style={{ background: 'radial-gradient(ellipse at top, #0d1f18 0%, #0a0f0d 70%)' }}>
            {messages.length === 0 && (
              <div className="flex justify-center mt-10">
                <span className="text-xs text-white/20 bg-white/5 px-3 py-1 rounded-full">No messages yet</span>
              </div>
            )}
            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.direction === 'outbound' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] md:max-w-[65%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                  msg.direction === 'outbound'
                    ? 'bg-emerald-600 text-white rounded-br-sm'
                    : 'bg-white/8 text-white/90 rounded-bl-sm border border-white/5'
                }`}>
                  <p>{msg.body}</p>
                  <div className={`flex items-center gap-1 mt-1 ${msg.direction === 'outbound' ? 'justify-end' : 'justify-start'}`}>
                    <span className="text-[10px] opacity-50">{formatTime(msg.created_at)}</span>
                    {msg.direction === 'outbound' && (
                      <span className="text-[10px] opacity-50">{msg.status === 'sending' ? '⏳' : '✓✓'}</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          {/* Reply box */}
          <div className="px-3 py-3 border-t border-white/5 bg-[#0f1612] flex items-end gap-2">
            <textarea
              value={reply}
              onChange={e => setReply(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendReply() } }}
              placeholder="Type a message..."
              rows={1}
              className="flex-1 bg-white/5 rounded-2xl px-4 py-3 text-sm text-white placeholder-white/20 outline-none focus:ring-1 focus:ring-emerald-500/40 resize-none transition"
              style={{ maxHeight: '120px' }}
            />
            <button
              onClick={sendReply}
              disabled={!reply.trim() || sending}
              className="w-11 h-11 rounded-full bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition shrink-0"
            >
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Desktop empty state */}
      {!selected && (
        <div className="hidden md:flex flex-1 flex-col items-center justify-center text-center gap-4"
          style={{ background: 'radial-gradient(ellipse at center, #0d1f18 0%, #0a0f0d 70%)' }}>
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center">
            <svg className="w-8 h-8 text-emerald-400/50" fill="currentColor" viewBox="0 0 24 24">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
            </svg>
          </div>
          <div>
            <p className="text-white/40 text-sm font-medium">Select a conversation</p>
            <p className="text-white/20 text-xs mt-1">Messages from your attendees will appear here</p>
          </div>
        </div>
      )}
    </div>
  )
}
