document.addEventListener('DOMContentLoaded', function () {
    // Функция для загрузки комментариев
    async function loadComments() {
        const commentsSection = document.getElementById('commentSection');
        if (!commentsSection) {
            console.error('commentsSection not found');
            return;  // Прерываем выполнение, если элемента нет
        }

        // Запрашиваем комментарии с сервера
        const response = await fetch('/api/comments');
        const feedbackData = await response.json();

        // Очищаем старые комментарии
        commentsSection.innerHTML = ''; 

        feedbackData.comments.forEach(comment => {
            const commentContainer = document.createElement('div');
            commentContainer.classList.add('comment');

            const commentText = document.createElement('p');
            commentText.textContent = `${comment.name}: ${comment.message}`;
            commentContainer.appendChild(commentText);

            // Добавляем форму для ответа
            const replyForm = document.createElement('form');
            replyForm.classList.add('replyForm');
            replyForm.innerHTML = `
                <input type="text" name="name" placeholder="Your Name" required />
                <textarea name="message" placeholder="Your Reply" required></textarea>
                <button type="submit">Post Reply</button>
            `;
            
            replyForm.addEventListener('submit', async (e) => {
                e.preventDefault();

                const formData = new FormData(e.target);
                const replyData = {
                    name: formData.get('name'),
                    message: formData.get('message'),
                    date: new Date().toISOString(),
                };

                try {
                    await fetch('/api/reply', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(replyData)
                    });

                    alert('Reply added!');
                    loadComments();  // Перезагружаем комментарии
                } catch (err) {
                    alert('Error submitting reply.');
                }
            });

            commentContainer.appendChild(replyForm);

            // Отображаем ответы
            if (comment.replies.length > 0) {
                const repliesContainer = document.createElement('div');
                repliesContainer.classList.add('replies');
                
                comment.replies.forEach(reply => {
                    const replyText = document.createElement('p');
                    replyText.textContent = `${reply.name}: ${reply.message}`;
                    repliesContainer.appendChild(replyText);
                });

                commentContainer.appendChild(repliesContainer);
            }

            commentsSection.appendChild(commentContainer);
        });
    }

    loadComments();  // Загружаем комментарии при загрузке страницы

    // Обработчик клика по кнопке отправки комментария
    document.getElementById('submitComment').addEventListener('click', async function (event) {
        event.preventDefault();  // Не даём стандартному поведению ссылки сработать

        const formData = new FormData(document.getElementById('commentForm'));
        const data = {
            name: formData.get('name'),
            message: formData.get('message'),
            date: new Date().toISOString(),
            replies: []  // Изначально нет ответов
        };

        try {
            const response = await fetch('/api/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });

            if (response.ok) {
                document.getElementById('feedbackResponse').innerHTML = '<span>Comment added successfully!</span>';
                document.getElementById('commentForm').reset();
                loadComments();  // Перезагружаем комментарии
            } else {
                document.getElementById('feedbackResponse').innerHTML = '<span>Something went wrong. Try again later.</span>';
            }
        } catch (error) {
            document.getElementById('feedbackResponse').innerHTML = '<span>Error: ' + error.message + '</span>';
        }
    });
});