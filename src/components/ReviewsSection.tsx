import { useState, type FC, type FormEvent } from 'react';
import { MessageSquarePlus, Star } from 'lucide-react';
import { LIMITS, type CustomerReview } from '../types/index.ts';
import { submitCustomerReview } from '../lib/firestore-service.ts';

interface ReviewsSectionProps {
  reviews: CustomerReview[];
}

export const ReviewsSection: FC<ReviewsSectionProps> = ({ reviews }) => {
  const [formOpen, setFormOpen] = useState(false);
  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (authorName.trim().length < 2) {
      setFeedback({ type: 'err', text: 'Informe seu nome.' });
      return;
    }
    if (comment.trim().length < 5) {
      setFeedback({ type: 'err', text: 'Escreva um breve comentário sobre sua experiência.' });
      return;
    }
    setSubmitting(true);
    try {
      await submitCustomerReview({ authorName, rating, comment });
      setAuthorName('');
      setRating(5);
      setComment('');
      setFormOpen(false);
      setFeedback({
        type: 'ok',
        text: 'Avaliação enviada! Ela será publicada após aprovação da equipe.',
      });
    } catch {
      setFeedback({
        type: 'err',
        text: 'Não foi possível enviar sua avaliação agora. Tente novamente.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="avaliacoes"
      className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 border-t border-[#F5F0E6]/10"
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-xs text-[#D9531E] font-medium mb-2">
              Experiências reais
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F5F0E6]">
              Avaliações dos clientes
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setFormOpen((v) => !v);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1A1714] hover:bg-[#221E1A] border border-[#F5F0E6]/15 text-[#F5F0E6] text-sm font-medium transition-colors self-start md:self-auto cursor-pointer"
          >
            <MessageSquarePlus className="w-4 h-4 text-[#D9531E]" />
            {formOpen ? 'Fechar formulário' : 'Deixar avaliação'}
          </button>
        </div>

        {feedback && (
          <div
            className={`mb-8 p-4 rounded-xl border text-sm ${
              feedback.type === 'ok'
                ? 'bg-[#1F7A4C]/15 border-[#1F7A4C]/40 text-[#F5F0E6]'
                : 'bg-[#881D1D]/20 border-[#A92525]/50 text-[#F5F0E6]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {formOpen && (
          <form
            onSubmit={handleSubmit}
            className="mb-12 p-6 sm:p-8 rounded-2xl bg-[#141210] border border-[#F5F0E6]/10 space-y-5 max-w-2xl"
          >
            <h3 className="font-display text-xl font-semibold text-[#F5F0E6]">
              Conte como foi seu pedido
            </h3>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#C8BCA8] mb-1.5">
                  Seu nome *
                </label>
                <input
                  type="text"
                  maxLength={LIMITS.REVIEW_AUTHOR_MAX}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Nome e sobrenome"
                  className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3.5 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#8E8272] focus:border-[#D9531E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#C8BCA8] mb-1.5">
                  Nota
                </label>
                <div className="flex items-center gap-1.5 h-[42px]">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setRating(value)}
                      aria-label={`Nota ${value} de 5`}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`w-6 h-6 transition-colors ${
                          value <= rating
                            ? 'fill-[#D9531E] text-[#D9531E]'
                            : 'text-[#8E8272]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C8BCA8] mb-1.5">
                Seu comentário *
              </label>
              <textarea
                rows={3}
                maxLength={LIMITS.REVIEW_COMMENT_MAX}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Qual lanche pediu? O que achou do sabor e atendimento?"
                className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3.5 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#8E8272] focus:border-[#D9531E] focus:outline-none resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-lg bg-[#C2410C] hover:bg-[#D9531E] disabled:opacity-60 text-[#F5F0E6] text-sm font-semibold transition-colors cursor-pointer"
            >
              {submitting ? 'Enviando...' : 'Enviar avaliação'}
            </button>
          </form>
        )}

        {reviews.length === 0 ? (
          <div className="rounded-2xl bg-[#141210] border border-[#F5F0E6]/10 p-10 text-center">
            <div className="flex items-center justify-center gap-1 mb-3 text-[#D9531E]">
              {[1, 2, 3, 4, 5].map((i) => (
                <Star key={i} className="w-5 h-5" />
              ))}
            </div>
            <p className="font-display text-xl text-[#F5F0E6] mb-2">
              Avaliações verificadas de quem já provou
            </p>
            <p className="text-sm text-[#C8BCA8] max-w-md mx-auto leading-relaxed">
              Não utilizamos depoimentos fictícios. Assim que os clientes enviam e a equipe aprova, as avaliações reais aparecem aqui.
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {reviews.map((rev) => (
              <article
                key={rev.id}
                className="p-6 rounded-2xl bg-[#141210] border border-[#F5F0E6]/10 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-0.5 mb-3 text-[#D9531E]">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${
                          i <= rev.rating ? 'fill-[#D9531E]' : 'text-[#3F3830]'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-sm text-[#F5F0E6]/90 leading-relaxed">
                    “{rev.comment}”
                  </p>
                </div>
                <p className="text-xs font-medium text-[#C8BCA8] pt-3 border-t border-[#F5F0E6]/8">
                  {rev.authorName}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
