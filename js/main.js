// Elementos da interface
const tabLogin = document.getElementById('tab-login');
const tabCadastro = document.getElementById('tab-cadastro');
const formLogin = document.getElementById('form-login');
const formCadastro = document.getElementById('form-cadastro');
const messageElement = document.getElementById('message');
const pixField = document.getElementById('pix-field');
const cadastroRoleSelect = document.getElementById('cadastro-role');
const authContainer = document.getElementById('auth-container');

// Variável global para o cliente Supabase
const supabase = window.supabase;

// Função para alternar formulários
function showForm(formToShow) {
    if (formLogin) formLogin.classList.add('hidden');
    if (formCadastro) formCadastro.classList.add('hidden');
    
    // Remove apenas a cor de fundo das abas para manter o texto branco
    if (tabLogin) tabLogin.classList.remove('bg-blue-300');
    if (tabCadastro) tabCadastro.classList.remove('bg-blue-300');
    
    if (formToShow === 'login' && formLogin) {
        formLogin.classList.remove('hidden');
        if (tabLogin) tabLogin.classList.add('');
    } else if (formToShow === 'cadastro' && formCadastro) {
        formCadastro.classList.remove('hidden');
        if (tabCadastro) tabCadastro.classList.add('');
    }
}

// Lógica para mostrar/esconder o campo PIX
if (cadastroRoleSelect) {
    cadastroRoleSelect.addEventListener('change', (e) => {
        if (e.target.value === 'barbeiro' && pixField) {
            pixField.classList.remove('hidden');
        } else if (pixField) {
            pixField.classList.add('hidden');
        }
    });
}

// Evento principal para inicializar a aplicação
document.addEventListener('DOMContentLoaded', async () => {
    // Adiciona eventos de clique nos botões de alternar formulário
    if (tabLogin) tabLogin.addEventListener('click', () => showForm('login'));
    if (tabCadastro) tabCadastro.addEventListener('click', () => showForm('cadastro'));

    // Verifica a sessão do usuário
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    const user = sessionData.session?.user;

    if (user && !sessionError) {
        // Usuário já está logado, redireciona com base na role
        const { data: userData, error: userRoleError } = await supabase
            .from('usuarios')
            .select('role')
            .eq('id', user.id)
            .single();

        if (userData?.role === 'barbeiro') {
            window.location.href = 'dashboard_barbeiro.html';
        } else {
            window.location.href = 'agenda.html';
        }
    } else {
        // Usuário não está logado, mostra o container de autenticação
        if (authContainer) {
            authContainer.classList.remove('hidden');
            showForm('login');
        }
    }

    // Lógica de Cadastro
    if (formCadastro) {
        formCadastro.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const nome = document.getElementById('cadastro-nome').value.trim();
            const email = document.getElementById('cadastro-email').value.trim();
            const senha = document.getElementById('cadastro-senha').value.trim();
            const telefone = document.getElementById('cadastro-telefone').value.trim();
            const pix = document.getElementById('cadastro-pix').value.trim();
            const whatsapp = document.getElementById('cadastro-whatsapp').value.trim();
            const role = document.getElementById('cadastro-role').value;
            
            if (!nome || !email || !senha || !telefone || !whatsapp) {
                messageElement.textContent = 'Por favor, preencha todos os campos.';
                messageElement.style.color = 'red';
                return;
            }

            const { data: authData, error: authError } = await supabase.auth.signUp({
                email: email,
                password: senha,
                options: { data: { role: role } }
            });

            if (authError) {
                messageElement.textContent = 'Erro no cadastro: ' + authError.message;
                messageElement.style.color = 'red';
                console.error(authError);
                return;
            }

            // Insere o usuário na tabela 'usuarios'
            const { error: userError } = await supabase
                .from('usuarios')
                .insert([{
                    id: authData.user.id, nome, email, telefone, whatsapp, pix_key: pix, role
                }]);

            if (userError) {
                messageElement.textContent = 'Usuário criado, mas houve um erro ao salvar os dados adicionais.';
                messageElement.style.color = 'red';
                console.error('Erro ao salvar dados do usuário:', userError);
            } else {
                messageElement.textContent = 'Cadastro realizado com sucesso! Redirecionando...';
                messageElement.style.color = 'green';
            }
            
            // Redireciona o usuário com base na role
            if (role === 'barbeiro') {
                window.location.href = 'dashboard_barbeiro.html';
            } else {
                window.location.href = 'agenda.html';
            }
        });
    }

    // Lógica de Login
    if (formLogin) {
        formLogin.addEventListener('submit', async (e) => {
            e.preventDefault();

            const email = document.getElementById('login-email').value.trim();
            const senha = document.getElementById('login-senha').value.trim();
            
            if (!email || !senha) {
                messageElement.textContent = 'Por favor, preencha todos os campos.';
                messageElement.style.color = 'red';
                return;
            }

            const { data, error } = await supabase.auth.signInWithPassword({
                email: email,
                password: senha,
            });

            if (error) {
                messageElement.textContent = 'Email ou senha incorretos.';
                messageElement.style.color = 'red';
                console.error(error);
                return;
            }

            // Tenta buscar a role do usuário. Se não encontrar, insere um novo registro.
            let { data: userData, error: userError } = await supabase
                .from('usuarios')
                .select('role')
                .eq('id', data.user.id)
                .single();

          // Se o erro for "The result contains 0 rows", insere o usuário
if (userError && userError.code === 'PGRST116') {
    console.warn('Usuário não encontrado na tabela `usuarios`, criando novo registro.');
    const { error: insertError } = await supabase
        .from('usuarios')
        .insert([{ 
            id: data.user.id, 
            email: data.user.email, 
            role: 'cliente',
            // Adicionado valores padrão para os campos que não podem ser nulos
            nome: '',
            senha: '', // Remova se a coluna 'senha' for anulável
            telefone: '',
            whatsapp: '',
            pix_key: null // <-- CORRIGIDO para corresponder ao seu banco
        }]);

    if (insertError) {
        console.error('Erro ao inserir usuário:', insertError);
        messageElement.textContent = 'Erro ao completar o login. Tente novamente.';
        messageElement.style.color = 'red';
        return;
    }
    // Sucesso na inserção, define a role para redirecionamento
    userData = { role: 'cliente' };
    userError = null;
}

            if (userError && userError.code !== 'PGRST116') {
                 messageElement.textContent = 'Não foi possível obter os dados do usuário. Tente novamente.';
                 messageElement.style.color = 'red';
                 console.error('Erro ao buscar a role do usuário:', userError);
                 return;
            }

            if (userData?.role === 'barbeiro') {
                window.location.href = 'dashboard_barbeiro.html';
            } else {
                window.location.href = 'agenda.html';
            }
        });
    }
});