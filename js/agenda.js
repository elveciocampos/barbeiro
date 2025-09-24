// js/agenda.js

const supabase = window.supabase;

// Elementos da interface
const logoutBtn = document.getElementById('logoutBtn');
const userAvatar = document.getElementById('userAvatar');
const userName = document.getElementById('userName');
const barbeiroSelect = document.getElementById('barbeiroSelect');
const servicoSelect = document.getElementById('servicoSelect');
const valorServicoSpan = document.getElementById('valorServico');
const dataSelect = document.getElementById('dataSelect');
const horarioSelect = document.getElementById('horarioSelect');
const pagamentoSelect = document.getElementById('pagamentoSelect');
const formAgendamento = document.getElementById('formAgendamento');
const agendamentoMessage = document.getElementById('agendamentoMessage');
const meusAgendamentosTableBody = document.getElementById('meusAgendamentosTableBody');

// Elementos do Modal de Upload de Avatar
const formUploadAvatar = document.getElementById('formUploadAvatar');
const avatarFile = document.getElementById('avatarFile');
const uploadMessage = document.getElementById('uploadMessage');
const uploadModal = new bootstrap.Modal(document.getElementById('uploadModal'));

// Elementos do Modal de Pagamento PIX
const pixModal = new bootstrap.Modal(document.getElementById('pixModal'));
const pixQrCode = document.getElementById('pixQrCode');
const pixKey = document.getElementById('pixKey');
const btnFalarBarbeiro = document.getElementById('btnFalarBarbeiro');

// Variáveis globais
let currentUser;
let allBarbers = [];
let allServices = [];

document.addEventListener('DOMContentLoaded', async () => {
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
        alert('Acesso negado. Por favor, faça login.');
        window.location.href = 'index.html';
        return;
    }
    currentUser = user;

    await loadClientData();
    await loadBarbers();
    await loadAllServices();
    await loadAppointments();

    dataSelect.min = new Date().toISOString().split('T')[0];
    
    // Event listeners para barbeiro e serviço
    barbeiroSelect.addEventListener('change', () => {
        updateServicesForBarber();
        if (dataSelect.value) {
            loadAvailableTimeSlots();
        }
    });

    servicoSelect.addEventListener('change', () => {
        const selectedService = allServices.find(s => s.id === servicoSelect.value);
        if (selectedService) {
            valorServicoSpan.textContent = `R$ ${selectedService.valor.toFixed(2)}`;
        } else {
            valorServicoSpan.textContent = `R$ 0,00`;
        }
    });
});

// Lógica de logout
if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
        const { error } = await supabase.auth.signOut();
        if (error) {
            console.error('Erro ao fazer logout:', error);
        }
        window.location.href = 'index.html';
    });
}

// Carregar dados do cliente
async function loadClientData() {
    const { data: userData, error: userError } = await supabase
        .from('usuarios')
        .select('nome, avatar_url')
        .eq('id', currentUser.id)
        .single();
    
    if (userError || !userData) {
        console.error('Erro ao carregar dados do cliente:', userError);
        userName.textContent = 'Cliente';
        userAvatar.src = 'https://via.placeholder.com/40';
        return;
    }

    userName.textContent = userData.nome || 'Cliente';
    userAvatar.src = userData.avatar_url || 'https://via.placeholder.com/40';
}

// Carregar lista de barbeiros
async function loadBarbers() {
    const { data, error } = await supabase
        .from('usuarios')
        .select('id, nome, pix_key, pix_qrcode_url')
        .eq('role', 'barbeiro');

    if (error) {
        console.error('Erro ao carregar barbeiros:', error);
        barbeiroSelect.innerHTML = `<option value="">Erro ao carregar</option>`;
        return;
    }

    allBarbers = data;
    barbeiroSelect.innerHTML = `<option value="" selected disabled>Selecione um barbeiro</option>`;
    
    allBarbers.forEach(barbeiro => {
        const option = document.createElement('option');
        option.value = barbeiro.id;
        option.textContent = barbeiro.nome;
        barbeiroSelect.appendChild(option);
    });
}

// Carrega TODOS os serviços
async function loadAllServices() {
    const { data, error } = await supabase
        .from('servicos')
        .select('id, nome, valor, barbeiro_id');

    if (error) {
        console.error('Erro ao carregar todos os serviços:', error);
        return;
    }
    allServices = data;
}

// Lógica para atualizar a lista de serviços quando o barbeiro muda
function updateServicesForBarber() {
    const selectedBarberId = barbeiroSelect.value;
    
    // Filtra os serviços que correspondem ao barbeiro selecionado
    const servicesForBarber = allServices.filter(s => s.barbeiro_id === selectedBarberId);
    
    servicoSelect.innerHTML = `<option value="" selected disabled>Selecione um serviço</option>`;

    if (servicesForBarber.length === 0) {
        servicoSelect.innerHTML = `<option value="" disabled>Nenhum serviço disponível</option>`;
    } else {
        servicesForBarber.forEach(servico => {
            const option = document.createElement('option');
            option.value = servico.id;
            option.textContent = `${servico.nome} - R$ ${parseFloat(servico.valor).toFixed(2)}`;
            servicoSelect.appendChild(option);
        });
    }

    // Reseta o valor do serviço exibido
    valorServicoSpan.textContent = `R$ 0,00`;
}

dataSelect.addEventListener('change', () => {
    if (barbeiroSelect.value) {
        loadAvailableTimeSlots();
    }
});

// Lógica para listar horários disponíveis
async function loadAvailableTimeSlots() {
    horarioSelect.innerHTML = `<option value="" selected disabled>Carregando...</option>`;
    horarioSelect.disabled = true;
    agendamentoMessage.textContent = '';

    const selectedBarbeiroId = barbeiroSelect.value;
    const selectedDate = dataSelect.value;

    if (!selectedBarbeiroId || !selectedDate) {
        horarioSelect.innerHTML = `<option value="" selected disabled>Selecione um barbeiro e uma data</option>`;
        horarioSelect.disabled = true;
        return;
    }
    
    const { data: closedDay, error: closedDayError } = await supabase
        .from('dias_fechados')
        .select('*')
        .eq('barbeiro_id', selectedBarbeiroId)
        .eq('data_fechada', selectedDate)
        .single();
        
    if (closedDay) {
        agendamentoMessage.textContent = 'Este barbeiro está indisponível neste dia.';
        agendamentoMessage.style.color = 'red';
        horarioSelect.innerHTML = `<option value="" selected disabled>Dia indisponível</option>`;
        return;
    }

    const { data: timeSlots, error } = await supabase
        .from('horarios_disponiveis')
        .select('id, data_hora')
        .eq('barbeiro_id', selectedBarbeiroId)
        .eq('status', 'disponivel')
        .gte('data_hora', `${selectedDate}T00:00:00Z`)
        .lt('data_hora', `${selectedDate}T23:59:59Z`)
        .order('data_hora', { ascending: true });

    if (error) {
        console.error('Erro ao carregar horários:', error);
        horarioSelect.innerHTML = `<option value="" selected disabled>Erro ao carregar</option>`;
        return;
    }

    horarioSelect.innerHTML = `<option value="" selected disabled>Selecione um horário</option>`;
    if (timeSlots.length === 0) {
        horarioSelect.innerHTML = `<option value="" disabled>Nenhum horário disponível neste dia</option>`;
        horarioSelect.disabled = true;
        agendamentoMessage.textContent = 'Não há horários disponíveis para este dia. Tente outro.';
        agendamentoMessage.style.color = 'red';
        return;
    }

    timeSlots.forEach(slot => {
        const option = document.createElement('option');
        option.value = slot.id;
        option.textContent = new Date(slot.data_hora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        horarioSelect.appendChild(option);
    });

    horarioSelect.disabled = false;
    agendamentoMessage.textContent = '';
}

// Lógica de agendamento
formAgendamento.addEventListener('submit', async (e) => {
    e.preventDefault();
    agendamentoMessage.textContent = 'Processando...';
    agendamentoMessage.style.color = 'orange';

    const selectedHorarioId = horarioSelect.value;
    const selectedPagamento = pagamentoSelect.value;
    const selectedBarbeiroId = barbeiroSelect.value;
    const selectedServicoId = servicoSelect.value;
    
    // Encontra o serviço selecionado para pegar seu valor
    const selectedService = allServices.find(s => s.id === selectedServicoId);
    const valorServico = selectedService ? selectedService.valor : 0;

    // Busca os dados do horário para obter a data e hora
    const { data: horarioData, error: horarioError } = await supabase
        .from('horarios_disponiveis')
        .select('data_hora')
        .eq('id', selectedHorarioId)
        .single();

    if (horarioError || !horarioData) {
        agendamentoMessage.textContent = 'Erro ao agendar. Horário indisponível.';
        agendamentoMessage.style.color = 'red';
        console.error('Erro ao buscar horário:', horarioError);
        return;
    }

    // Tenta inserir o agendamento
    const { data, error } = await supabase
        .from('agendamentos')
        .insert([
            {
                cliente_id: currentUser.id,
                barbeiro_id: selectedBarbeiroId,
                horario_id: selectedHorarioId,
                data_hora: horarioData.data_hora,
                servico_id: selectedServicoId,
                valor_servico: valorServico,
                status: 'pendente',
                tipo_pagamento: selectedPagamento
            }
        ])
        .select();

    if (error) {
        agendamentoMessage.textContent = 'Erro ao agendar. Tente novamente.';
        agendamentoMessage.style.color = 'red';
        console.error('Erro ao agendar:', error);
        return;
    }

    // Atualiza o status do horário para 'agendado'
    const { error: updateError } = await supabase
        .from('horarios_disponiveis')
        .update({ status: 'agendado' })
        .eq('id', selectedHorarioId);

    if (updateError) {
        console.error('Erro ao atualizar status do horário:', updateError);
    }
    
    agendamentoMessage.textContent = 'Agendamento realizado com sucesso!';
    agendamentoMessage.style.color = 'green';
    formAgendamento.reset();
    servicoSelect.innerHTML = `<option value="" selected disabled>Selecione um serviço</option>`;
    horarioSelect.innerHTML = `<option value="" selected disabled>Selecione um barbeiro e uma data</option>`;
    horarioSelect.disabled = true;

    // Se for PIX, exibe o modal
    if (selectedPagamento === 'pix') {
        const selectedBarber = allBarbers.find(b => b.id === selectedBarbeiroId);
        if (selectedBarber) {
            if (selectedBarber.pix_qrcode_url) {
                pixQrCode.src = selectedBarber.pix_qrcode_url;
                pixQrCode.style.display = 'block';
            } else {
                pixQrCode.style.display = 'none';
            }
            pixKey.textContent = selectedBarber.pix_key || 'Não informada';
            pixModal.show();
        }
    }

    await loadAppointments();
});

// Lógica para listar os agendamentos do cliente
async function loadAppointments() {
    const { data: appointments, error } = await supabase
        .from('agendamentos')
        .select(`
            id,
            data_hora,
            status,
            tipo_pagamento,
            valor_servico,
            barbeiro:barbeiro_id(nome),
            servico:servico_id(nome)
        `)
        .eq('cliente_id', currentUser.id)
        .order('data_hora', { ascending: true });

    if (error) {
        console.error('Erro ao carregar agendamentos:', error);
        meusAgendamentosTableBody.innerHTML = `<tr><td colspan="6" class="text-danger text-center">Erro ao carregar agendamentos.</td></tr>`;
        return;
    }
    
    meusAgendamentosTableBody.innerHTML = '';
    if (appointments.length === 0) {
        meusAgendamentosTableBody.innerHTML = `<tr><td colspan="6" class="text-muted text-center">Nenhum agendamento encontrado.</td></tr>`;
        return;
    }

    appointments.forEach(appointment => {
        const row = document.createElement('tr');
        // Define a classe da badge com base no status
        const statusClass = appointment.status === 'confirmado' ? 'bg-success' : appointment.status === 'cancelado' ? 'bg-danger' : 'bg-warning';
        const barbeiroNome = appointment.barbeiro?.nome || 'Barbeiro Indisponível';
        const servicoNome = appointment.servico?.nome || 'Serviço Indisponível';
        const valorServico = appointment.valor_servico !== null && appointment.valor_servico !== undefined ? `R$ ${parseFloat(appointment.valor_servico).toFixed(2)}` : 'N/A';
        
        row.innerHTML = `
            <td>${barbeiroNome}</td>
            <td>${servicoNome}</td>
            <td>${valorServico}</td>
            <td>${new Date(appointment.data_hora).toLocaleString('pt-BR')}</td>
            <td>
                <span class="badge ${statusClass}">${appointment.status}</span>
                <span class="badge bg-secondary">${appointment.tipo_pagamento}</span>
            </td>
            <td>
                ${['pendente', 'confirmado'].includes(appointment.status) ? `<button class="btn btn-danger btn-sm" onclick="cancelAppointment('${appointment.id}')">Cancelar</button>` : ''}
            </td>
        `;
        meusAgendamentosTableBody.appendChild(row);
    });
}

// Lógica de cancelamento
window.cancelAppointment = async (agendamentoId) => {
    const confirmation = confirm('Tem certeza que deseja cancelar este agendamento?');
    if (!confirmation) return;

    const { data: agendamento, error } = await supabase
        .from('agendamentos')
        .update({ status: 'cancelado' })
        .eq('id', agendamentoId)
        .select()
        .single();

    if (error) {
        console.error('Erro ao cancelar agendamento:', error);
        alert('Erro ao cancelar o agendamento. Tente novamente.');
    } else {
        await loadAppointments();
        alert('Agendamento cancelado com sucesso!');
    }

if (formUploadAvatar) {
    formUploadAvatar.addEventListener('submit', async (e) => {
        e.preventDefault();
        const file = avatarFile.files[0];
        if (!file) {
            uploadMessage.textContent = 'Por favor, selecione um arquivo.';
            uploadMessage.style.color = 'red';
            return;
        }

        const fileName = `${currentUser.id}_${Date.now()}`;
        // Altere o caminho do arquivo para a pasta 'clientes'
        const filePath = `cliente/${fileName}`;

        uploadMessage.textContent = 'Enviando imagem...';
        uploadMessage.style.color = 'orange';

        const { data: uploadData, error: uploadError } = await supabase.storage
            .from('avatars')
            .upload(filePath, file, { upsert: true }); // Adicionado upsert: true para sobrescrever se o arquivo já existir

        if (uploadError) {
            console.error('Erro ao fazer upload:', uploadError);
            uploadMessage.textContent = 'Erro no upload. Tente novamente.';
            uploadMessage.style.color = 'red';
            return;
        }

        const { data: { publicUrl } } = supabase.storage
            .from('avatars')
            .getPublicUrl(filePath);

            // Adicione este log para verificar a URL pública gerada
console.log('URL Pública do Avatar:', publicUrl);

        if (!publicUrl) {
            uploadMessage.textContent = 'Erro ao obter URL pública.';
            uploadMessage.style.color = 'red';
            return;
        }

        const { error: updateError } = await supabase
            .from('usuarios')
            .update({ avatar_url: publicUrl })
            .eq('id', currentUser.id);

        if (updateError) {
            console.error('Erro ao atualizar URL do avatar:', updateError);
            uploadMessage.textContent = 'Erro ao salvar o avatar. Tente novamente.';
            uploadMessage.style.color = 'red';
        } else {
            uploadMessage.textContent = 'Avatar atualizado com sucesso!';
            uploadMessage.style.color = 'green';
            userAvatar.src = publicUrl;
            setTimeout(() => {
                uploadModal.hide();
                uploadMessage.textContent = '';
            }, 1500);
        }
    });
}




// Lógica de cancelamento
window.cancelAppointment = async (agendamentoId) => {
    const confirmation = confirm('Tem certeza que deseja cancelar este agendamento?');
    if (!confirmation) return;

    // Apenas atualiza o status no banco de dados
    const { error: updateError } = await supabase
        .from('agendamentos')
        .update({ status: 'cancelado' })
        .eq('id', agendamentoId);

    if (updateError) {
        console.error('Erro ao cancelar agendamento:', updateError.message);
        alert('Erro ao cancelar o agendamento. Tente novamente.');
    } else {
        // Recarrega a lista de agendamentos do cliente
        await loadAppointments();
        alert('Agendamento cancelado com sucesso!');
    }
};

    



}