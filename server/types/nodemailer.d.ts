declare module "nodemailer" {
  type SmtpOptions = {
    host: string;
    port: number;
    secure: boolean;
    auth?: { user: string; pass: string };
  };

  type MessageOptions = {
    from: string;
    to: string;
    subject: string;
    text: string;
  };

  type Transporter = {
    sendMail(message: MessageOptions): Promise<{ accepted: Array<string | { address: string }> }>;
  };

  const nodemailer: {
    createTransport(options: SmtpOptions): Transporter;
  };

  export default nodemailer;
}
