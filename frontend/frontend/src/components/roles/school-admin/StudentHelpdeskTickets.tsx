import { useEffect, useState } from 'react';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Eye, Loader2, MessageSquare, Paperclip, Phone, RefreshCw, Search } from 'lucide-react';
import { toast } from 'sonner';
import { helpdeskTicketService, HelpdeskTicket } from '@/api/school_admin/helpdeskTicketService';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

const PAGE_SIZE = 10;
const REPLY_MAX = 2000; // NEW-17: same limit as the server

export function StudentHelpdeskTickets() {
    const [tickets, setTickets] = useState<HelpdeskTicket[]>([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedTicket, setSelectedTicket] = useState<HelpdeskTicket | null>(null);
    const [closingTicket, setClosingTicket] = useState(false);
    const [replyText, setReplyText] = useState('');

    // NEW-17: a fresh, empty reply box for every ticket opened
    useEffect(() => {
        setReplyText('');
    }, [selectedTicket?.id]);

    const fetchTickets = async () => {
        setLoading(true);
        try {
            const response = await helpdeskTicketService.getTickets(page, PAGE_SIZE);
            if (!response.success) {
                throw new Error('The ticket service returned an unsuccessful response.');
            }
            setTickets(response.data);
            setTotal(response.pagination.total);
            setTotalPages(Math.max(response.pagination.totalPages, 1));
        } catch (error) {
            console.error('Failed to fetch student tickets:', error);
            toast.error('Failed to load student tickets. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTickets();
    }, [page]);

    const filteredTickets = tickets.filter(ticket => {
        const searchText = searchTerm.toLowerCase();
        return [
            ticket.subject,
            ticket.description,
            ticket.category,
            ticket.student_full_name,
            ticket.class_name || '',
            ticket.division_name || '',
        ].some(value => value.toLowerCase().includes(searchText));
    });

    const formatDate = (dateString: string) => new Date(dateString).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });

    const closeTicket = async () => {
        if (!selectedTicket || selectedTicket.status?.toLowerCase() === 'closed') return;

        setClosingTicket(true);
        try {
            const response = await helpdeskTicketService.closeTicket(selectedTicket.id, replyText.trim());
            if (!response.success) {
                throw new Error('The ticket service returned an unsuccessful response.');
            }

            const closedTicket = {
                ...selectedTicket,
                status: response.data.status,
                school_reply: response.data.school_reply,
                replied_at: response.data.replied_at,
            };
            setTickets(currentTickets => currentTickets.map(ticket =>
                ticket.id === selectedTicket.id ? closedTicket : ticket
            ));
            setSelectedTicket(closedTicket);
            toast.success(response.data.school_reply ? 'Ticket closed. The parent can see your reply in the app.' : 'Ticket closed.');
        } catch (error: any) {
            console.error('Failed to close student ticket:', error);
            toast.error(error?.response?.data?.message || 'Failed to close the ticket. Please try again.');
        } finally {
            setClosingTicket(false);
        }
    };

    return (
        <div className="min-h-screen space-y-8 bg-gradient-to-br from-slate-50 to-blue-50/30 p-6 md:p-8">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
                <div>
                    <h1 className="text-4xl font-extrabold tracking-tight text-slate-900">Student Tickets</h1>
                    <p className="mt-2 text-lg font-medium text-slate-500">Review messages submitted by students.</p>
                </div>
                <div className="flex items-center gap-3">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                        <Input
                            aria-label="Search student tickets"
                            placeholder="Search tickets..."
                            className="h-11 w-full rounded-xl bg-white pl-10 md:w-80"
                            value={searchTerm}
                            onChange={event => setSearchTerm(event.target.value)}
                        />
                    </div>
                    <Button
                        variant="outline"
                        size="icon"
                        aria-label="Refresh tickets"
                        onClick={fetchTickets}
                        disabled={loading}
                        className="h-11 w-11 shrink-0 rounded-xl bg-white"
                    >
                        <RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} />
                    </Button>
                </div>
            </div>

            <Card className="overflow-hidden rounded-2xl border-none bg-white/90 shadow-xl">
                <CardContent className="p-0">
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader className="bg-slate-50">
                                <TableRow>
                                    <TableHead className="px-6">Subject</TableHead>
                                    <TableHead className="px-6">Category</TableHead>
                                    <TableHead className="px-6">Student</TableHead>
                                    <TableHead className="px-6">Mobile</TableHead>
                                    <TableHead className="px-6">Status</TableHead>
                                    <TableHead className="px-6">Date</TableHead>
                                    <TableHead className="px-6 text-right">Message</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading && tickets.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={7} className="h-64 text-center">
                                            <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
                                        </TableCell>
                                    </TableRow>
                                ) : filteredTickets.length > 0 ? (
                                    filteredTickets.map(ticket => (
                                        <TableRow key={ticket.id} className="hover:bg-primary/5">
                                            <TableCell className="max-w-xs px-6 font-semibold text-slate-900">
                                                <span className="block truncate">{ticket.subject}</span>
                                            </TableCell>
                                            <TableCell className="px-6">{ticket.category}</TableCell>
                                            <TableCell className="px-6 text-slate-600">
                                                <div className="font-medium text-slate-900">
                                                    {ticket.student_full_name || 'Unknown student'}
                                                </div>
                                                <div>Class: {ticket.class_name || '-'}</div>
                                                <div>Division: {ticket.division_name || '-'}</div>
                                            </TableCell>
                                            <TableCell className="whitespace-nowrap px-6 text-slate-600">
                                                {ticket.student_mobile ? (
                                                    <a href={`tel:${ticket.student_mobile}`} className="inline-flex items-center gap-2 hover:text-primary">
                                                        <Phone className="h-4 w-4" />
                                                        {ticket.student_mobile}
                                                    </a>
                                                ) : '-'}
                                            </TableCell>
                                            <TableCell className="px-6">
                                                <Badge variant="secondary">
                                                    {ticket.status?.toLowerCase() === 'closed' ? 'Closed' : ticket.status || 'Open'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="whitespace-nowrap px-6 text-slate-500">
                                                {formatDate(ticket.created_at)}
                                            </TableCell>
                                            <TableCell className="px-6 text-right">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => setSelectedTicket(ticket)}
                                                    className="rounded-lg"
                                                >
                                                    <Eye className="mr-2 h-4 w-4" />
                                                    View message
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={7} className="h-64 text-center">
                                            <MessageSquare className="mx-auto mb-4 h-10 w-10 text-slate-300" />
                                            <p className="font-semibold text-slate-700">
                                                {searchTerm ? 'No matching student tickets.' : 'No student tickets found.'}
                                            </p>
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            <div className="flex items-center justify-between rounded-xl bg-white/70 p-4">
                <span className="text-sm text-slate-500">
                    {total === 0 ? 'No tickets' : `Showing ${(page - 1) * PAGE_SIZE + 1}-${Math.min(page * PAGE_SIZE, total)} of ${total}`}
                </span>
                <div className="flex gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(currentPage => currentPage - 1)}
                        disabled={page === 1 || loading}
                    >
                        <ChevronLeft className="mr-1 h-4 w-4" />
                        Previous
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(currentPage => currentPage + 1)}
                        disabled={page >= totalPages || loading}
                    >
                        Next
                        <ChevronRight className="ml-1 h-4 w-4" />
                    </Button>
                </div>
            </div>

            <Dialog open={selectedTicket !== null} onOpenChange={open => !open && setSelectedTicket(null)}>
                <DialogContent className="max-h-[85vh] max-w-3xl overflow-hidden rounded-2xl p-0">
                    {selectedTicket && (
                        <div className="max-h-[85vh] overflow-y-auto">
                            <div className="border-b bg-slate-50/80 px-6 py-6 sm:px-8">
                                <DialogHeader className="space-y-4 text-left">
                                    <div className="flex flex-wrap items-center gap-3">
                                        <Badge variant="secondary" className="px-3 py-1 text-sm">
                                            {selectedTicket.status?.toLowerCase() === 'closed' ? 'Closed' : selectedTicket.status || 'Open'}
                                        </Badge>
                                        <span className="flex items-center gap-2 text-sm text-slate-500">
                                            <CalendarDays className="h-4 w-4" />
                                            {formatDate(selectedTicket.created_at)}
                                        </span>
                                        <span className="text-sm text-slate-400">Ticket #{selectedTicket.id}</span>
                                    </div>
                                    <div>
                                        <DialogTitle className="break-words text-2xl font-bold leading-tight text-slate-900">
                                            {selectedTicket.subject}
                                        </DialogTitle>
                                        <DialogDescription className="mt-2 text-sm text-slate-500">
                                            Review the student's message and ticket details below.
                                        </DialogDescription>
                                    </div>
                                </DialogHeader>
                            </div>
                            <div className="space-y-7 px-6 py-6 sm:px-8">
                                <section aria-labelledby="ticket-student-details" className="space-y-3">
                                    <h3 id="ticket-student-details" className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                        Student details
                                    </h3>
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <div className="rounded-xl border bg-white p-4">
                                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Student</p>
                                            <p className="mt-1 break-words font-semibold text-slate-900">
                                                {selectedTicket.student_full_name || 'Unknown student'}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border bg-white p-4">
                                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Class and division</p>
                                            <p className="mt-1 font-semibold text-slate-900">
                                                {selectedTicket.class_name || '-'} <span className="font-normal text-slate-400">/</span> {selectedTicket.division_name || '-'}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border bg-white p-4">
                                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Category</p>
                                            <p className="mt-1 font-semibold text-slate-900">{selectedTicket.category}</p>
                                        </div>
                                        <div className="rounded-xl border bg-white p-4">
                                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Mobile</p>
                                            {selectedTicket.student_mobile ? (
                                                <a href={`tel:${selectedTicket.student_mobile}`} className="mt-1 inline-flex items-center gap-2 font-semibold text-primary hover:underline">
                                                    <Phone className="h-4 w-4" />
                                                    {selectedTicket.student_mobile}
                                                </a>
                                            ) : (
                                                <p className="mt-1 text-slate-500">Not provided</p>
                                            )}
                                        </div>
                                    </div>
                                </section>

                                <section aria-labelledby="ticket-message" className="space-y-3">
                                    <h3 id="ticket-message" className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                        Student message
                                    </h3>
                                    <div className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border bg-slate-50 p-5 text-base leading-7 text-slate-700">
                                        {selectedTicket.description}
                                    </div>
                                </section>

                                {selectedTicket.attachment && (
                                    <a
                                        href={selectedTicket.attachment}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-4 text-sm font-semibold text-primary transition-colors hover:bg-blue-50"
                                    >
                                        <Paperclip className="h-5 w-5 shrink-0" />
                                        <span>View ticket attachment</span>
                                    </a>
                                )}

                                {selectedTicket.status?.toLowerCase() === 'closed' && selectedTicket.school_reply && (
                                    <section aria-labelledby="ticket-school-reply" className="space-y-3">
                                        <h3 id="ticket-school-reply" className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                            School reply
                                            {selectedTicket.replied_at && (
                                                <span className="ml-2 font-normal normal-case tracking-normal text-slate-400">
                                                    {formatDate(selectedTicket.replied_at)}
                                                </span>
                                            )}
                                        </h3>
                                        <div className="whitespace-pre-wrap break-words rounded-xl border border-green-100 bg-green-50/60 p-5 text-base leading-7 text-slate-700">
                                            {selectedTicket.school_reply}
                                        </div>
                                    </section>
                                )}

                                {selectedTicket.status?.toLowerCase() !== 'closed' && (
                                    <div className="space-y-3 border-t pt-5">
                                        <label htmlFor="ticket-reply" className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                            Reply to the parent (optional)
                                        </label>
                                        <Textarea
                                            id="ticket-reply"
                                            value={replyText}
                                            onChange={event => setReplyText(event.target.value)}
                                            maxLength={REPLY_MAX}
                                            rows={4}
                                            placeholder="Write the answer the parent will see in the app with this ticket."
                                            disabled={closingTicket}
                                        />
                                        <div className="flex items-center justify-between gap-3">
                                            <span className="text-xs text-slate-400">{replyText.length}/{REPLY_MAX}</span>
                                            <Button onClick={closeTicket} disabled={closingTicket}>
                                                {closingTicket ? (
                                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                ) : (
                                                    <Check className="mr-2 h-4 w-4" />
                                                )}
                                                {replyText.trim() ? 'Send reply and close' : 'Close ticket'}
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
