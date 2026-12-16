import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, FileText, Lock, Pencil, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '@/lib/api-client';
import { formatDisplayDate, toDateKey } from '@/lib/date';
import type { JournalEntry, MoodType, NoteItem } from '@/types/api';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Select, Textarea } from '@/components/ui/input';
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
} from '@/components/shared/states';
import { useToast } from '@/components/ui/toast';

export function NotesPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [tab, setTab] = React.useState<'notes' | 'journal'>('notes');
  const [search, setSearch] = React.useState('');
  const [journalSearch, setJournalSearch] = React.useState('');
  const [noteModalOpen, setNoteModalOpen] = React.useState(false);
  const [editingNote, setEditingNote] = React.useState<NoteItem | null>(null);
  const [deleteNoteId, setDeleteNoteId] = React.useState<string | null>(null);
  const [deleteJournalDate, setDeleteJournalDate] = React.useState<string | null>(null);
  const [revealedIds, setRevealedIds] = React.useState<Record<string, boolean>>({});

  // Note form
  const [noteTitle, setNoteTitle] = React.useState('');
  const [noteContent, setNoteContent] = React.useState('');
  const [noteTags, setNoteTags] = React.useState('');
  const [noteDate, setNoteDate] = React.useState(() => toDateKey());

  // Journal form
  const [entryDate, setEntryDate] = React.useState(() => toDateKey());
  const [mood, setMood] = React.useState<MoodType>('GOOD');
  const [gratitude, setGratitude] = React.useState('');
  const [reflection, setReflection] = React.useState('');
  const [isPrivate, setIsPrivate] = React.useState(false);

  const { data: notes, isLoading: notesLoading, error: notesError, refetch } = useQuery({
    queryKey: ['notes', search],
    queryFn: () =>
      api
        .get<{ data: NoteItem[] }>(
          search.trim() ? `/notes?search=${encodeURIComponent(search.trim())}` : '/notes',
        )
        .then((r) => r.data),
  });

  const { data: journalEntries, isLoading: journalLoading } = useQuery({
    queryKey: ['journal'],
    queryFn: () => api.get<{ data: JournalEntry[] }>('/journal').then((r) => r.data),
  });

  const resetNoteForm = () => {
    setEditingNote(null);
    setNoteTitle('');
    setNoteContent('');
    setNoteTags('');
    setNoteDate(toDateKey());
  };

  const openCreateNote = () => {
    resetNoteForm();
    setNoteModalOpen(true);
  };

  const openEditNote = (note: NoteItem) => {
    setEditingNote(note);
    setNoteTitle(note.title);
    setNoteContent(note.content);
    setNoteTags(note.tags.join(', '));
    const dateTag = note.tags.find((t) => /^\d{4}-\d{2}-\d{2}$/.test(t));
    setNoteDate(dateTag || toDateKey(new Date(note.updatedAt)));
    setNoteModalOpen(true);
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTags = noteTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (noteDate && !parsedTags.includes(noteDate)) {
      parsedTags.push(noteDate);
    }

    if (editingNote) {
      await api.patch(`/notes/${editingNote.id}`, {
        title: noteTitle.trim(),
        content: noteContent,
        tags: parsedTags,
      });
      notify('Note updated');
    } else {
      await api.post('/notes', {
        title: noteTitle.trim(),
        content: noteContent,
        tags: parsedTags,
      });
      notify('Note saved');
    }
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['notes'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
    ]);
    resetNoteForm();
    setNoteModalOpen(false);
  };

  const handleTogglePin = async (note: NoteItem) => {
    await api.patch(`/notes/${note.id}`, { isPinned: !note.isPinned });
    await queryClient.invalidateQueries({ queryKey: ['notes'] });
  };

  const handleDeleteNote = async () => {
    if (!deleteNoteId) return;
    await api.delete(`/notes/${deleteNoteId}`);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['notes'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
    ]);
    notify('Note deleted');
    setDeleteNoteId(null);
  };

  const handleSaveJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.put(`/journal/${entryDate}`, {
      mood,
      gratitude: gratitude || undefined,
      reflection: reflection || undefined,
      isPrivate,
    });
    await queryClient.invalidateQueries({ queryKey: ['journal'] });
    notify('Journal entry saved');
  };

  const handleLoadJournalIntoEditor = (entry: JournalEntry) => {
    setEntryDate(entry.entryDate.slice(0, 10));
    setMood(entry.mood || 'GOOD');
    setGratitude(entry.gratitude || '');
    setReflection(entry.reflection || '');
    setIsPrivate(entry.isPrivate);
  };

  const handleDeleteJournal = async () => {
    if (!deleteJournalDate) return;
    await api.delete(`/journal/${deleteJournalDate}`);
    await queryClient.invalidateQueries({ queryKey: ['journal'] });
    notify('Journal entry deleted');
    setDeleteJournalDate(null);
  };

  const filteredJournal = React.useMemo(() => {
    const q = journalSearch.trim().toLowerCase();
    if (!q) return journalEntries || [];
    return (journalEntries || []).filter(
      (e) =>
        (e.gratitude || '').toLowerCase().includes(q) ||
        (e.reflection || '').toLowerCase().includes(q) ||
        (e.mood || '').toLowerCase().includes(q) ||
        e.entryDate.slice(0, 10).includes(q),
    );
  }, [journalEntries, journalSearch]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-editorial text-2xl font-bold text-[#172033]">
            Notes &amp; Private Journal
          </h1>
          <p className="text-sm text-[#64748B]">
            Quick scratchpad notes, tagged ideas, and daily mood &amp; gratitude reflections.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={tab === 'notes' ? 'default' : 'outline'}
            onClick={() => setTab('notes')}
          >
            Notes
          </Button>
          <Button
            variant={tab === 'journal' ? 'default' : 'outline'}
            onClick={() => setTab('journal')}
          >
            Journal
          </Button>
        </div>
      </div>

      {tab === 'notes' ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notes by title, content, or tag…"
                className="pl-9"
              />
            </div>
            <Button onClick={openCreateNote}>
              <Plus className="h-4 w-4" /> New Note
            </Button>
          </div>

          {notesLoading ? (
            <LoadingSkeleton rows={3} />
          ) : notesError ? (
            <ErrorBanner message="Failed to load notes" onRetry={() => refetch()} />
          ) : !notes?.length ? (
            <EmptyState
              title="No notes yet"
              description="Capture ideas, reading highlights, or meeting notes."
              actionLabel="Create Note"
              onAction={openCreateNote}
              icon={<FileText className="h-6 w-6" />}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {notes.map((n) => (
                <Card key={n.id} className="flex flex-col justify-between">
                  <div>
                    <CardHeader>
                      <CardTitle className="truncate">{n.title}</CardTitle>
                      <div className="flex items-center gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Edit ${n.title}`}
                          onClick={() => openEditNote(n)}
                        >
                          <Pencil className="h-4 w-4 text-[#64748B]" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={n.isPinned ? 'Unpin note' : 'Pin note'}
                          onClick={() => handleTogglePin(n)}
                        >
                          <Pin
                            className={`h-4 w-4 ${
                              n.isPinned ? 'text-[#6D28D9]' : 'text-[#64748B]'
                            }`}
                          />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Delete note"
                          onClick={() => setDeleteNoteId(n.id)}
                        >
                          <Trash2 className="h-4 w-4 text-rose-500" />
                        </Button>
                      </div>
                    </CardHeader>
                    <p className="whitespace-pre-wrap text-sm text-[#64748B]">{n.content}</p>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {n.isQuickScratchpad && <Badge tone="violet">Quick Scratchpad</Badge>}
                    {n.tags.map((tag) => (
                      <Badge key={tag} tone="coral">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Write Journal Entry</CardTitle>
            </CardHeader>
            <form onSubmit={handleSaveJournal} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">Date</label>
                  <Input
                    type="date"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">Mood</label>
                  <Select value={mood} onChange={(e) => setMood(e.target.value as MoodType)}>
                    <option value="GREAT">Great</option>
                    <option value="GOOD">Good</option>
                    <option value="NEUTRAL">Neutral</option>
                    <option value="LOW">Low</option>
                    <option value="STRESSED">Stressed</option>
                  </Select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Gratitude</label>
                <Input
                  value={gratitude}
                  onChange={(e) => setGratitude(e.target.value)}
                  placeholder="Something you appreciate today…"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Reflection
                </label>
                <Textarea
                  rows={4}
                  value={reflection}
                  onChange={(e) => setReflection(e.target.value)}
                  placeholder="How did today feel?"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-[#172033]">
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(e) => setIsPrivate(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#6D28D9]"
                />
                <span>Mark as Private (blur preview until clicked)</span>
              </label>
              <Button type="submit" className="w-full">
                Save Journal Entry
              </Button>
            </form>
          </Card>

          <div className="space-y-3 lg:col-span-7">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                value={journalSearch}
                onChange={(e) => setJournalSearch(e.target.value)}
                placeholder="Search journal entries by mood, gratitude, reflection, or date…"
                className="pl-9"
              />
            </div>

            {journalLoading ? (
              <LoadingSkeleton rows={3} />
            ) : !filteredJournal.length ? (
              <EmptyState
                title="No journal entries found"
                description="Write your first gratitude and reflection entry."
              />
            ) : (
              filteredJournal.map((entry) => {
                const isBlurred = entry.isPrivate && !revealedIds[entry.id];
                const entryKey = entry.entryDate.slice(0, 10);
                return (
                  <Card key={entry.id}>
                    <CardHeader>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle>{formatDisplayDate(entry.entryDate)}</CardTitle>
                        {entry.mood && <Badge tone="mint">{entry.mood}</Badge>}
                        {entry.isPrivate && (
                          <Badge tone="violet">
                            <Lock className="h-3 w-3" /> Private
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        {entry.isPrivate && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setRevealedIds((prev) => ({
                                ...prev,
                                [entry.id]: !prev[entry.id],
                              }))
                            }
                          >
                            {isBlurred ? (
                              <>
                                <Eye className="h-3.5 w-3.5" /> Reveal
                              </>
                            ) : (
                              <>
                                <EyeOff className="h-3.5 w-3.5" /> Hide
                              </>
                            )}
                          </Button>
                        )}
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Edit journal entry for ${entryKey}`}
                          onClick={() => handleLoadJournalIntoEditor(entry)}
                        >
                          <Pencil className="h-4 w-4 text-[#64748B]" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Delete journal entry for ${entryKey}`}
                          onClick={() => setDeleteJournalDate(entryKey)}
                        >
                          <Trash2 className="h-4 w-4 text-rose-500" />
                        </Button>
                      </div>
                    </CardHeader>
                    <div className={isBlurred ? 'select-none blur-sm transition-all' : ''}>
                      {entry.gratitude && (
                        <p className="text-sm text-[#172033]">
                          <strong>Gratitude:</strong> {entry.gratitude}
                        </p>
                      )}
                      {entry.reflection && (
                        <p className="mt-1.5 text-sm text-[#64748B]">{entry.reflection}</p>
                      )}
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        </div>
      )}

      <Dialog
        open={noteModalOpen}
        onOpenChange={(open) => {
          setNoteModalOpen(open);
          if (!open) resetNoteForm();
        }}
      >
        <DialogContent title={editingNote ? 'Edit Note' : 'New Note'}>
          <form onSubmit={handleSaveNote} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Title</label>
              <Input
                required
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="2027 Reading Ideas"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Date</label>
              <Input
                type="date"
                value={noteDate}
                onChange={(e) => setNoteDate(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Content</label>
              <Textarea
                required
                rows={4}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">
                Tags (comma-separated)
              </label>
              <Input
                value={noteTags}
                onChange={(e) => setNoteTags(e.target.value)}
                placeholder="2027, books, ideas"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setNoteModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">{editingNote ? 'Save Changes' : 'Save Note'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteNoteId)}
        onOpenChange={(o) => !o && setDeleteNoteId(null)}
        title="Delete Note"
        description="Are you sure you want to delete this note?"
        confirmLabel="Delete"
        onConfirm={handleDeleteNote}
      />

      <ConfirmDialog
        open={Boolean(deleteJournalDate)}
        onOpenChange={(o) => !o && setDeleteJournalDate(null)}
        title="Delete Journal Entry"
        description="Are you sure you want to delete this journal entry?"
        confirmLabel="Delete"
        onConfirm={handleDeleteJournal}
      />
    </div>
  );
}
