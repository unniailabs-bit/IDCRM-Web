import axiosInstance from '../axiosInstance';

export interface HelpdeskTicket {
    id: number | string;
    student_id: number | string;
    student_full_name: string;
    class_name: string | null;
    division_name: string | null;
    student_mobile: string | null;
    category: string;
    subject: string;
    description: string;
    attachment: string | null;
    status: string | null;
    created_at: string;
    updated_at: string;
}

export interface HelpdeskTicketsResponse {
    success: boolean;
    data: HelpdeskTicket[];
    pagination: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    };
}

export interface CloseHelpdeskTicketResponse {
    success: boolean;
    data: {
        id: number | string;
        status: string;
    };
}

export const helpdeskTicketService = {
    getTickets: async (page: number = 1, limit: number = 10): Promise<HelpdeskTicketsResponse> => {
        const response = await axiosInstance.get('/api/school/helpdesk-tickets', {
            params: { page, limit },
        });
        return response.data;
    },
    closeTicket: async (id: number | string): Promise<CloseHelpdeskTicketResponse> => {
        const response = await axiosInstance.patch(`/api/school/helpdesk-tickets/${id}/close`);
        return response.data;
    },
};
