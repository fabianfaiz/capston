import PageLayout from './PageLayout';
import Programs from './Programs';
import ZakatCalculator from './ZakatCalculator';

export default function ProgramPage() {
    return (
        <PageLayout>
            {({ onDonateClick }) => (
                <>
                    <Programs onSelectProgram={(data) => onDonateClick(data)} />
                    <ZakatCalculator onPayZakat={(data) => onDonateClick(data)} />
                </>
            )}
        </PageLayout>
    );
}
