import { AttachmentService } from './services/attachment-service'
import { AuthService } from './services/auth-service'
import { SystemService } from './services/system-service'
import { TicketService } from './services/ticket-service'
import { attachmentRepository } from './repositories/attachment-repository'
import { replyRepository } from './repositories/reply-repository'
import { ticketRepository } from './repositories/ticket-repository'
import { userRepository } from './repositories/user-repository'
import { systemRepository } from './repositories/system-repository'

export const ticketService = new TicketService(ticketRepository, replyRepository)
export const attachmentService = new AttachmentService(attachmentRepository, ticketService)
export const authService = new AuthService(userRepository)
export const systemService = new SystemService(systemRepository)
